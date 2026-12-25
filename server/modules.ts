// 🧩 モジュールレジストリとレシピ実行
// モジュールは Manifest とハンドラーの組で登録する。
// レシピはノードを直列に実行し、各ノードの出力が次のノードの入力になる。
// ポート接続の検証は実行前にも行い、不正なレシピは実行時に例外で弾く。

import type {
  BranchConfig,
  BranchOperator,
  FetchConfig,
  ModuleManifest,
  ModuleStep,
  ModuleValue,
  Recipe,
  RecipeResult,
} from "../shared/module";
import { answer } from "./llm";
import { fetchExternalText, validateFetchUrl } from "./fetch";
import {
  keywordRelevanceScore,
  keywordTermsMatch,
  parseKeywordTerms,
  type KeywordField,
} from "./keyword-search";

type Handler = (
  input: Record<string, ModuleValue>,
  config: Record<string, unknown>,
  signal?: AbortSignal,
) => Promise<{ output: Record<string, ModuleValue>; mode?: "demo" | "llm" }>;
type RegisteredModule = { manifest: ModuleManifest; run: Handler };

// 📝 ポート値は文字列前提で扱うモジュールが多いため、取り出しを共通化する。
const asText = (value: ModuleValue | undefined) =>
  typeof value === "string" ? value : "";

const registry: RegisteredModule[] = [
  {
    manifest: {
      id: "input.message",
      name: "ユーザー入力",
      version: "1.0.0",
      category: "input",
      description: "メッセージをレシピへ渡します。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [{ name: "text", type: "text", description: "入力テキスト" }],
    },
    run: async (input) => ({ output: { text: asText(input.text) } }),
  },
  {
    manifest: {
      id: "text.context",
      name: "コンテキスト付与",
      version: "1.0.0",
      category: "knowledge",
      description: "固定コンテキストを追加します。",
      inputs: [
        {
          name: "text",
          type: "text",
          required: true,
          description: "元のテキスト",
        },
      ],
      outputs: [
        { name: "text", type: "text", description: "追加後のテキスト" },
      ],
    },
    run: async (input, config) => ({
      output: {
        text: [
          typeof config.context === "string" ? config.context : "",
          asText(input.text),
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    }),
  },
  {
    manifest: {
      id: "ai.respond",
      name: "AI応答",
      version: "1.0.0",
      category: "reasoning",
      description: "接続済みLLMまたはデモエンジンで回答します。",
      inputs: [
        { name: "text", type: "text", required: true, description: "質問" },
      ],
      outputs: [
        { name: "answer", type: "text", description: "回答" },
        { name: "model", type: "text", description: "応答したモデル" },
        { name: "fallback", type: "json", description: "予備へ切り替えたか" },
      ],
    },
    run: async (input, _config, signal) => {
      const result = await answer(asText(input.text), signal);
      // 🏷️ どのモデルで応答したかをステップ出力へ残し、履歴から追えるようにする。
      return {
        output: {
          answer: result.answer,
          model: result.model || "demo",
          fallback: result.fallback,
        },
        mode: result.mode,
      };
    },
  },
  {
    manifest: {
      id: "output.markdown",
      name: "Markdown出力",
      version: "1.0.0",
      category: "output",
      description: "回答を表示用テキストにします。",
      inputs: [
        { name: "answer", type: "text", required: true, description: "回答" },
      ],
      outputs: [{ name: "markdown", type: "text", description: "表示結果" }],
    },
    // 📤 answer が無ければ text をそのまま表示に回す（要約などの前段と直結できる）。
    run: async (input) => ({
      output: { markdown: asText(input.answer) || asText(input.text) },
    }),
  },
  {
    manifest: {
      id: "text.summarize",
      name: "要約",
      version: "1.0.0",
      category: "transform",
      description: "入力文の先頭文を使う決定的な要約です。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [{ name: "summary", type: "text", description: "要約" }],
    },
    run: async (input) => {
      // ✂️ 文の区切りは元の句読点を保持して先頭 2 文を取る。
      // 単純な split + join では英語の "." が "。" に化け、終端の句読点も落ちる。
      const sentences =
        asText(input.text)
          .match(/[^。.!?！？]+[。.!?！？]?/g)
          ?.map((sentence) => sentence.trim())
          .filter(Boolean) || [];
      const summary = sentences
        .slice(0, 2)
        .join(" ")
        .replace(/([、。！？]) /g, "$1");
      return { output: { summary, text: summary } };
    },
  },
  {
    manifest: {
      id: "text.keyword-extract",
      name: "キーワード抽出",
      version: "1.0.0",
      category: "transform",
      description: "入力から簡易キーワードを抽出します。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [{ name: "keywords", type: "text", description: "キーワード" }],
    },
    run: async (input) => {
      // 🔑 語の前後にある句読点を取り除き、大文字小文字を区別せず重複を除いて先頭 8 件を取る。
      const seen = new Set<string>();
      const words: string[] = [];
      for (const raw of asText(input.text).split(/\s+/)) {
        const word = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
        const key = word.toLowerCase();
        if (word.length > 2 && !seen.has(key)) {
          seen.add(key);
          words.push(word);
          if (words.length === 8) break;
        }
      }
      const keywords = words.join(", ");
      return { output: { keywords, text: keywords } };
    },
  },
  {
    manifest: {
      id: "knowledge.glossary",
      name: "用語集コンテキスト",
      version: "1.0.0",
      category: "knowledge",
      description: "設定した用語集を入力へ付加します。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [{ name: "text", type: "text", description: "拡張入力" }],
    },
    run: async (input, config) => ({
      output: {
        text: `${typeof config.glossary === "string" ? config.glossary : ""}\n\n${asText(input.text)}`.trim(),
      },
    }),
  },
  {
    manifest: {
      id: "control.branch",
      name: "条件分岐",
      version: "1.0.0",
      category: "control",
      description:
        "条件で真/偽を判定し、後段へ流すテキストを切り替えます。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [
        { name: "text", type: "text", description: "分岐後のテキスト" },
        { name: "branch", type: "text", description: "true または false" },
        { name: "matched", type: "json", description: "条件に一致したか" },
      ],
    },
    run: async (input, config) => {
      const text = asText(input.text);
      const matched = evaluateBranch(text, config as BranchConfig);
      const template = matched
        ? (config as BranchConfig).whenTrue
        : (config as BranchConfig).whenFalse;
      return {
        output: {
          text:
            typeof template === "string" && template !== ""
              ? template.replaceAll("{text}", text)
              : text,
          branch: matched ? "true" : "false",
          matched,
        },
      };
    },
  },
  {
    manifest: {
      id: "knowledge.fetch",
      name: "外部データ取得",
      version: "1.0.0",
      category: "knowledge",
      description:
        "許可ドメインの URL からテキストを取得し、入力へ付加します。",
      inputs: [
        { name: "text", type: "text", required: true, description: "入力" },
      ],
      outputs: [
        { name: "text", type: "text", description: "取得結果を付加した入力" },
        { name: "source", type: "text", description: "取得元 URL（クエリ除く）" },
        { name: "status", type: "json", description: "HTTP ステータス" },
      ],
    },
    run: async (input, config, signal) => {
      // 🌐 SSRF 対策（許可ドメイン・宛先検証・サイズ上限）は fetch.ts が担う。
      const fetched = await fetchExternalText(
        (config as FetchConfig).url ?? "",
        signal,
      );
      return {
        output: {
          text: [fetched.text.trim(), asText(input.text)]
            .filter(Boolean)
            .join("\n\n"),
          source: fetched.source,
          status: fetched.status,
        },
      };
    },
  },
];

// 🔀 条件分岐の評価。演算子と値は config で受け取り、
// matches（正規表現）は長さ上限と例外処理で安全側に倒す。
const branchOperators: BranchOperator[] = [
  "contains",
  "not-contains",
  "equals",
  "starts-with",
  "ends-with",
  "matches",
];

function evaluateBranch(text: string, config: BranchConfig): boolean {
  const operator = config.operator ?? "contains";
  const value = typeof config.value === "string" ? config.value : "";
  switch (operator) {
    case "contains":
      return text.includes(value);
    case "not-contains":
      return !text.includes(value);
    case "equals":
      return text === value;
    case "starts-with":
      return text.startsWith(value);
    case "ends-with":
      return text.endsWith(value);
    case "matches":
      try {
        return new RegExp(value).test(text);
      } catch {
        return false;
      }
  }
}

// 📋 標準レシピ: input.message → ai.respond → output.markdown
export const defaultRecipe: Recipe = {
  id: "default-answer",
  name: "標準回答",
  description: "入力をAI応答へ渡しMarkdownで出力します。",
  nodes: [
    { id: "input", moduleId: "input.message" },
    { id: "respond", moduleId: "ai.respond" },
    { id: "output", moduleId: "output.markdown" },
  ],
};

export const listModules = (): ModuleManifest[] =>
  registry.map((item) => item.manifest);

// 🔎 モジュール一覧の絞り込み条件。検証は shared/validation.ts が担う。
export type ModuleListMatch =
  | "all"
  | "name"
  | "description"
  | "id"
  | "category"
  | "port";
export type ModuleShape =
  | "multi-multi"
  | "multi-single"
  | "multi-none"
  | "single-multi"
  | "single-single"
  | "single-none"
  | "none-multi"
  | "none-single"
  | "none-none";
export type ModuleProfile =
  | "required-json"
  | "required-text"
  | "optional-json"
  | "optional-text";
export type ModuleDetailCategory =
  | "required-json-text"
  | "required-json-notext"
  | "required-nojson-text"
  | "required-nojson-notext"
  | "optional-json-text"
  | "optional-json-notext"
  | "optional-nojson-text"
  | "optional-nojson-notext";
export type ModuleExtendedCategory =
  | "required-json-text-described"
  | "required-json-text-plain"
  | "required-json-notext-described"
  | "required-json-notext-plain"
  | "required-nojson-text-described"
  | "required-nojson-text-plain"
  | "required-nojson-notext-described"
  | "required-nojson-notext-plain"
  | "optional-json-text-described"
  | "optional-json-text-plain"
  | "optional-json-notext-described"
  | "optional-json-notext-plain"
  | "optional-nojson-text-described"
  | "optional-nojson-text-plain"
  | "optional-nojson-notext-described"
  | "optional-nojson-notext-plain";
export type ModuleFullCategory =
  | "required-json-text-described-spaced"
  | "required-json-text-described-compact"
  | "required-json-text-plain-spaced"
  | "required-json-text-plain-compact"
  | "required-json-notext-described-spaced"
  | "required-json-notext-described-compact"
  | "required-json-notext-plain-spaced"
  | "required-json-notext-plain-compact"
  | "required-nojson-text-described-spaced"
  | "required-nojson-text-described-compact"
  | "required-nojson-text-plain-spaced"
  | "required-nojson-text-plain-compact"
  | "required-nojson-notext-described-spaced"
  | "required-nojson-notext-described-compact"
  | "required-nojson-notext-plain-spaced"
  | "required-nojson-notext-plain-compact"
  | "optional-json-text-described-spaced"
  | "optional-json-text-described-compact"
  | "optional-json-text-plain-spaced"
  | "optional-json-text-plain-compact"
  | "optional-json-notext-described-spaced"
  | "optional-json-notext-described-compact"
  | "optional-json-notext-plain-spaced"
  | "optional-json-notext-plain-compact"
  | "optional-nojson-text-described-spaced"
  | "optional-nojson-text-described-compact"
  | "optional-nojson-text-plain-spaced"
  | "optional-nojson-text-plain-compact"
  | "optional-nojson-notext-described-spaced"
  | "optional-nojson-notext-described-compact"
  | "optional-nojson-notext-plain-spaced"
  | "optional-nojson-notext-plain-compact";
export type ModuleCompleteCategory =
  `${ModuleFullCategory}-description-${"spaced" | "compact"}`;
export type ModuleListQuery = {
  q?: string;
  category?: ModuleManifest["category"];
  // 🚫 除外カテゴリ（このカテゴリのモジュールを除く）。
  excludeCategory?: ModuleManifest["category"];
  // 🔎 キーワードの対象。省略時はすべて（ポートの名前・説明・型を含む）。
  match?: ModuleListMatch;
  // 🔌 入力か出力にこの型のポートを持つものだけ。
  portType?: "text" | "json";
  // 🚫 除外ポート型（この型のポートを持つものを除く）。
  excludePortType?: "text" | "json";
  // 📌 必須入力ポートの有無。
  hasRequiredInput?: boolean;
  // 🏷️ 版の完全一致と除外版。
  version?: string;
  excludeVersion?: string;
  // 🔌 入力／出力ポート型と除外。
  inputPortType?: "text" | "json";
  excludeInputPortType?: "text" | "json";
  outputPortType?: "text" | "json";
  excludeOutputPortType?: "text" | "json";
  // 🔢 必須入力ポート数と名前／説明文字数の範囲。
  minRequiredInputs?: number;
  maxRequiredInputs?: number;
  minNameLength?: number;
  maxNameLength?: number;
  minDescriptionLength?: number;
  maxDescriptionLength?: number;
  // 🔢 ポート総数（入力＋出力）の範囲。
  minPorts?: number;
  maxPorts?: number;
  // 🔢 入力・出力ポート数の範囲。
  minInputs?: number;
  maxInputs?: number;
  minOutputs?: number;
  maxOutputs?: number;
  // 🧩 複合区分（必須入力の有無×JSON ポートの有無）と除外。
  profile?: ModuleProfile;
  excludeProfile?: ModuleProfile;
  // 🔢 ID・最長ポート名の文字数、任意入力・text／json ポート数の範囲。
  minIdLength?: number;
  maxIdLength?: number;
  minLongestPortNameLength?: number;
  maxLongestPortNameLength?: number;
  minOptionalInputs?: number;
  maxOptionalInputs?: number;
  minTextPorts?: number;
  maxTextPorts?: number;
  minJsonPorts?: number;
  maxJsonPorts?: number;
  // 🧩 入出力の形区分（入力なし／単一／複数×出力なし／単一／複数）と除外。
  shape?: ModuleShape;
  excludeShape?: ModuleShape;
  // 🔢 ポート名・ポート説明の合計と最長ポート説明の文字数範囲。
  minTotalPortNameLength?: number;
  maxTotalPortNameLength?: number;
  minTotalPortDescriptionLength?: number;
  maxTotalPortDescriptionLength?: number;
  minLongestPortDescriptionLength?: number;
  maxLongestPortDescriptionLength?: number;
  // 🧩 詳細区分（必須入力×JSON×text ポートの有無）と除外。
  detailCategory?: ModuleDetailCategory;
  excludeDetailCategory?: ModuleDetailCategory;
  // 🔢 名前・説明・ID の合計／最長項目の文字数範囲。
  minTotalLength?: number;
  maxTotalLength?: number;
  minLongestLength?: number;
  maxLongestLength?: number;
  // 🧩 拡張区分（詳細区分×説明の有無）と除外。
  extendedCategory?: ModuleExtendedCategory;
  excludeExtendedCategory?: ModuleExtendedCategory;
  // 🔢 IDの区分数（ドット区切り）と除外。
  idSegments?: number;
  excludeIdSegments?: number;
  // 🔢 名前・説明・ID の最短項目の文字数範囲。
  minShortestLength?: number;
  maxShortestLength?: number;
  // 🧩 全区分（拡張区分×名前の空白の有無）と除外。
  fullCategory?: ModuleFullCategory;
  excludeFullCategory?: ModuleFullCategory;
  // 🔢 IDの最初／最後の区分の文字数と除外（日時記録が無い代替）。
  idFirstSegmentLength?: number;
  excludeIdFirstSegmentLength?: number;
  idLastSegmentLength?: number;
  excludeIdLastSegmentLength?: number;
  // 🔤 名前・説明・ID の最長と最短の文字数差の範囲。
  minLengthSpread?: number;
  maxLengthSpread?: number;
  // 🧩 完全区分（全区分×説明の空白の有無）と除外。
  completeCategory?: ModuleCompleteCategory;
  excludeCompleteCategory?: ModuleCompleteCategory;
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
    | "registry"
    | "relevance"
    | "name-asc"
    | "name-desc"
    | "category"
    | "id-asc"
    | "id-desc"
    | "ports-asc"
    | "ports-desc"
    | "inputs-asc"
    | "inputs-desc"
    | "outputs-asc"
    | "outputs-desc"
    | "category-desc"
    | "version-asc"
    | "version-desc"
    | "name-length-asc"
    | "name-length-desc"
    | "description-length-asc"
    | "description-length-desc"
    | "required-inputs-asc"
    | "required-inputs-desc"
    | "required-first"
    | "optional-first"
    | "profile"
    | "profile-desc"
    | "id-length-asc"
    | "id-length-desc"
    | "longest-port-name-asc"
    | "longest-port-name-desc"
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

// 🔎 キーワード対象の項目を集める。ポートは名前・説明・型を対象にする。
function moduleSearchFields(
  item: ModuleManifest,
  match: ModuleListMatch,
): KeywordField[] {
  const all: KeywordField[] = [
    { kind: "id", value: item.id.toLowerCase() },
    { kind: "name", value: item.name.toLowerCase() },
    { kind: "description", value: item.description.toLowerCase() },
    { kind: "category", value: item.category.toLowerCase() },
    ...[...item.inputs, ...item.outputs].flatMap((port) => [
      { kind: "port", value: port.name.toLowerCase() },
      { kind: "port", value: port.description.toLowerCase() },
      { kind: "port", value: port.type.toLowerCase() },
    ]),
  ];
  return match === "all" ? all : all.filter((field) => field.kind === match);
}

// 🧩 キーワード・カテゴリ等で絞り込み、並び替えて返す。
// キーワードは空白区切りの複数語・"引用句"・-語の除外として解釈する。
// カテゴリ集計と全件数は絞り込み前の全件から数え、
// 画面の選択肢が絞り込みで消えないようにする。
export function searchModules(query: ModuleListQuery = {}) {
  const all = listModules();
  const terms = parseKeywordTerms(query.q);
  const match = query.match || "all";
  const portCount = (item: ModuleManifest) =>
    item.inputs.length + item.outputs.length;
  const hasRequiredInput = (item: ModuleManifest) =>
    item.inputs.some((port) => port.required);
  const requiredCount = (item: ModuleManifest) =>
    item.inputs.filter((port) => port.required).length;
  // 🔤 文字数はコードポイント数で数える。
  const textLength = (value: string) => [...value].length;
  // 🧩 複合区分は必須入力あり・JSON ありを先に並べる。
  const profileOf = (item: ModuleManifest): ModuleProfile =>
    hasRequiredInput(item)
      ? [...item.inputs, ...item.outputs].some((port) => port.type === "json")
        ? "required-json"
        : "required-text"
      : [...item.inputs, ...item.outputs].some((port) => port.type === "json")
        ? "optional-json"
        : "optional-text";
  const profileRank = (item: ModuleManifest) =>
    [
      "required-json",
      "required-text",
      "optional-json",
      "optional-text",
    ].indexOf(profileOf(item));
  const optionalCount = (item: ModuleManifest) =>
    item.inputs.filter((port) => !port.required).length;
  const portsOfType = (item: ModuleManifest, type: "text" | "json") =>
    [...item.inputs, ...item.outputs].filter((port) => port.type === type)
      .length;
  const longestPortName = (item: ModuleManifest) =>
    Math.max(
      0,
      ...[...item.inputs, ...item.outputs].map((port) =>
        textLength(port.name),
      ),
    );
  // 🧩 入出力の形区分は入力複数・出力複数を先に並べる。
  const shapeOf = (item: ModuleManifest): ModuleShape => {
    const bucket = (count: number) =>
      count === 0 ? "none" : count === 1 ? "single" : "multi";
    return `${bucket(item.inputs.length)}-${bucket(item.outputs.length)}` as ModuleShape;
  };
  const shapeRank = (item: ModuleManifest) =>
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
  const totalPortNameLength = (item: ModuleManifest) =>
    [...item.inputs, ...item.outputs].reduce(
      (sum, port) => sum + textLength(port.name),
      0,
    );
  const totalPortDescriptionLength = (item: ModuleManifest) =>
    [...item.inputs, ...item.outputs].reduce(
      (sum, port) => sum + textLength(port.description),
      0,
    );
  const longestPortDescriptionLength = (item: ModuleManifest) =>
    Math.max(
      0,
      ...[...item.inputs, ...item.outputs].map((port) =>
        textLength(port.description),
      ),
    );
  // 🧩 詳細区分は必須入力あり・JSON あり・text ありを先に並べる。
  const detailOf = (item: ModuleManifest): ModuleDetailCategory =>
    `${hasRequiredInput(item) ? "required" : "optional"}-${
      portsOfType(item, "json") > 0 ? "json" : "nojson"
    }-${portsOfType(item, "text") > 0 ? "text" : "notext"}` as ModuleDetailCategory;
  const detailRank = (item: ModuleManifest) =>
    [
      "required-json-text",
      "required-json-notext",
      "required-nojson-text",
      "required-nojson-notext",
      "optional-json-text",
      "optional-json-notext",
      "optional-nojson-text",
      "optional-nojson-notext",
    ].indexOf(detailOf(item));
  // 🔤 合計は名前・説明・ID の合計、最長項目はそのうち最長。
  const totalLength = (item: ModuleManifest) =>
    textLength(item.name) + textLength(item.description) + textLength(item.id);
  const longestLength = (item: ModuleManifest) =>
    Math.max(
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    );
  // 🧩 拡張区分と、ID区分数・最短項目。
  const extendedOf = (item: ModuleManifest): ModuleExtendedCategory =>
    `${detailOf(item)}-${item.description ? "described" : "plain"}` as ModuleExtendedCategory;
  const extendedCategoryValues = [
      "required-json-text-described",
      "required-json-text-plain",
      "required-json-notext-described",
      "required-json-notext-plain",
      "required-nojson-text-described",
      "required-nojson-text-plain",
      "required-nojson-notext-described",
      "required-nojson-notext-plain",
      "optional-json-text-described",
      "optional-json-text-plain",
      "optional-json-notext-described",
      "optional-json-notext-plain",
      "optional-nojson-text-described",
      "optional-nojson-text-plain",
      "optional-nojson-notext-described",
      "optional-nojson-notext-plain",
    ] as const;
  const extendedRank = (item: ModuleManifest) =>
    extendedCategoryValues.indexOf(extendedOf(item));
  // 🧩 全区分は拡張区分の順に名前の空白ありを空白なしより先に並べる。
  const fullCategoryValues = extendedCategoryValues.flatMap((extended) => [
    `${extended}-spaced`,
    `${extended}-compact`,
  ]) as readonly ModuleFullCategory[];
  const fullOf = (item: ModuleManifest): ModuleFullCategory =>
    `${extendedOf(item)}-${/\s/.test(item.name) ? "spaced" : "compact"}` as ModuleFullCategory;
  const fullRank = (item: ModuleManifest) =>
    fullCategoryValues.indexOf(fullOf(item));
  const idSegments = (item: ModuleManifest) => item.id.split(".").length;
  const idFirstSegmentLength = (item: ModuleManifest) =>
    textLength(item.id.split(".")[0] ?? "");
  const idLastSegmentLength = (item: ModuleManifest) =>
    textLength(item.id.split(".").at(-1) ?? "");
  const shortestLength = (item: ModuleManifest) =>
    Math.min(
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    );
  const lengthSpread = (item: ModuleManifest) =>
    longestLength(item) - shortestLength(item);
  // 🧩 完全区分は全区分の順に説明の空白ありを空白なしより先に並べる。
  const completeCategoryValues = fullCategoryValues.flatMap((full) => [
    `${full}-description-spaced`,
    `${full}-description-compact`,
  ]) as readonly ModuleCompleteCategory[];
  const completeOf = (item: ModuleManifest): ModuleCompleteCategory =>
    `${fullOf(item)}-description-${/\s/.test(item.description) ? "spaced" : "compact"}` as ModuleCompleteCategory;
  const completeRank = (item: ModuleManifest) =>
    completeCategoryValues.indexOf(completeOf(item));
  const categoryLength = (item: ModuleManifest) => textLength(item.category);
  const versionLength = (item: ModuleManifest) => textLength(item.version);
  // 🔤 中央値項目は名前・説明・ID の真ん中の文字数、単語数は空白区切り。
  const medianLength = (item: ModuleManifest) =>
    [
      textLength(item.name),
      textLength(item.description),
      textLength(item.id),
    ].sort((a, b) => a - b)[1];
  const wordCount = (value: string) =>
    value.trim() === "" ? 0 : value.trim().split(/\s+/).length;
  const nameWords = (item: ModuleManifest) => wordCount(item.name);
  const descriptionWords = (item: ModuleManifest) => wordCount(item.description);
  const modules = all.filter((item) => {
    if (query.category && item.category !== query.category) return false;
    if (query.excludeCategory && item.category === query.excludeCategory)
      return false;
    if (
      query.portType &&
      ![...item.inputs, ...item.outputs].some(
        (port) => port.type === query.portType,
      )
    )
      return false;
    if (
      query.excludePortType &&
      [...item.inputs, ...item.outputs].some(
        (port) => port.type === query.excludePortType,
      )
    )
      return false;
    if (
      query.hasRequiredInput !== undefined &&
      hasRequiredInput(item) !== query.hasRequiredInput
    )
      return false;
    if (query.version && item.version !== query.version) return false;
    if (query.excludeVersion && item.version === query.excludeVersion)
      return false;
    if (
      query.inputPortType &&
      !item.inputs.some((port) => port.type === query.inputPortType)
    )
      return false;
    if (
      query.excludeInputPortType &&
      item.inputs.some((port) => port.type === query.excludeInputPortType)
    )
      return false;
    if (
      query.outputPortType &&
      !item.outputs.some((port) => port.type === query.outputPortType)
    )
      return false;
    if (
      query.excludeOutputPortType &&
      item.outputs.some((port) => port.type === query.excludeOutputPortType)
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
    if (query.minPorts !== undefined && portCount(item) < query.minPorts)
      return false;
    if (query.maxPorts !== undefined && portCount(item) > query.maxPorts)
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
      query.minLongestPortNameLength !== undefined &&
      longestPortName(item) < query.minLongestPortNameLength
    )
      return false;
    if (
      query.maxLongestPortNameLength !== undefined &&
      longestPortName(item) > query.maxLongestPortNameLength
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
    if (terms.length === 0) return true;
    return keywordTermsMatch(moduleSearchFields(item, match), terms);
  });
  // ↕️ 既定はレジストリ登録順のまま。名前順は ID で安定させる。
  // 関連度順は名前・ID・カテゴリ・ポート・説明の順に一致を重く数え、
  // 同点は登録順で安定させる。
  const registryOrder = new Map(all.map((item, index) => [item.id, index]));
  const byRegistry = (a: ModuleManifest, b: ModuleManifest) =>
    (registryOrder.get(a.id) ?? 0) - (registryOrder.get(b.id) ?? 0);
  if (query.sort === "relevance") {
    const weights = { name: 40, id: 25, category: 20, port: 10, description: 15 };
    modules.sort(
      (a, b) =>
        keywordRelevanceScore(moduleSearchFields(b, match), terms, weights) -
          keywordRelevanceScore(moduleSearchFields(a, match), terms, weights) ||
        byRegistry(a, b),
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
      (a, b) =>
        a.category.localeCompare(b.category) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (query.sort === "id-asc" || query.sort === "id-desc") {
    const direction = query.sort === "id-asc" ? 1 : -1;
    modules.sort((a, b) => direction * a.id.localeCompare(b.id));
  } else if (query.sort === "ports-asc" || query.sort === "ports-desc") {
    const direction = query.sort === "ports-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (portCount(a) - portCount(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (query.sort === "inputs-asc" || query.sort === "inputs-desc") {
    const direction = query.sort === "inputs-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (a.inputs.length - b.inputs.length) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (query.sort === "outputs-asc" || query.sort === "outputs-desc") {
    const direction = query.sort === "outputs-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (a.outputs.length - b.outputs.length) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (query.sort === "category-desc") {
    modules.sort(
      (a, b) =>
        b.category.localeCompare(a.category) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (query.sort === "version-asc" || query.sort === "version-desc") {
    const direction = query.sort === "version-asc" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction *
          a.version.localeCompare(b.version, undefined, { numeric: true }) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (
    query.sort === "name-length-asc" ||
    query.sort === "name-length-desc" ||
    query.sort === "description-length-asc" ||
    query.sort === "description-length-desc" ||
    query.sort === "required-inputs-asc" ||
    query.sort === "required-inputs-desc"
  ) {
    const direction = query.sort.endsWith("-asc") ? 1 : -1;
    const measure = (item: ModuleManifest) =>
      query.sort?.startsWith("name-length")
        ? textLength(item.name)
        : query.sort?.startsWith("description-length")
          ? textLength(item.description)
          : requiredCount(item);
    modules.sort(
      (a, b) =>
        direction * (measure(a) - measure(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (
    query.sort === "required-first" ||
    query.sort === "optional-first"
  ) {
    const rank = (item: ModuleManifest) =>
      hasRequiredInput(item) === (query.sort === "required-first") ? 0 : 1;
    modules.sort(
      (a, b) =>
        rank(a) - rank(b) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  if (query.sort === "profile" || query.sort === "profile-desc") {
    const direction = query.sort === "profile" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (profileRank(a) - profileRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  } else if (
    query.sort === "id-length-asc" ||
    query.sort === "id-length-desc" ||
    query.sort === "longest-port-name-asc" ||
    query.sort === "longest-port-name-desc" ||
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
    const measure = (item: ModuleManifest) =>
      query.sort?.startsWith("id-length")
        ? textLength(item.id)
        : query.sort?.startsWith("longest-port-name")
          ? longestPortName(item)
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
      (a, b) =>
        direction * (measure(a) - measure(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  if (query.sort === "shape" || query.sort === "shape-desc") {
    const direction = query.sort === "shape" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (shapeRank(a) - shapeRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
    );
  }
  if (
    query.sort === "detail-category" ||
    query.sort === "detail-category-desc"
  ) {
    const direction = query.sort === "detail-category" ? 1 : -1;
    modules.sort(
      (a, b) =>
        direction * (detailRank(a) - detailRank(b)) ||
        a.name.localeCompare(b.name, "ja") ||
        a.id.localeCompare(b.id),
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
  const versionCounts = new Map<string, number>();
  for (const item of all) {
    categoryCounts.set(item.category, (categoryCounts.get(item.category) || 0) + 1);
    versionCounts.set(item.version, (versionCounts.get(item.version) || 0) + 1);
  }
  return {
    modules,
    total: modules.length,
    totalAll: all.length,
    categories: [...categoryCounts.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => a.category.localeCompare(b.category)),
    versions: [...versionCounts.entries()]
      .map(([version, count]) => ({ version, count }))
      .sort((a, b) =>
        a.version.localeCompare(b.version, undefined, { numeric: true }),
      ),
    // 🔢 選択肢の件数は絞り込み前の全件から数える。
    counts: {
      portTypes: {
        text: all.filter((item) =>
          [...item.inputs, ...item.outputs].some(
            (port) => port.type === "text",
          ),
        ).length,
        json: all.filter((item) =>
          [...item.inputs, ...item.outputs].some(
            (port) => port.type === "json",
          ),
        ).length,
      },
      requiredInput: {
        with: all.filter(hasRequiredInput).length,
        without: all.filter((item) => !hasRequiredInput(item)).length,
      },
      inputPortTypes: {
        text: all.filter((item) =>
          item.inputs.some((port) => port.type === "text"),
        ).length,
        json: all.filter((item) =>
          item.inputs.some((port) => port.type === "json"),
        ).length,
      },
      profiles: {
        requiredJson: all.filter((item) => profileOf(item) === "required-json")
          .length,
        requiredText: all.filter((item) => profileOf(item) === "required-text")
          .length,
        optionalJson: all.filter((item) => profileOf(item) === "optional-json")
          .length,
        optionalText: all.filter((item) => profileOf(item) === "optional-text")
          .length,
      },
      extendedCategories: [
        { value: "required-json-text-described", count: all.filter((item) => extendedOf(item) === "required-json-text-described").length },
        { value: "required-json-text-plain", count: all.filter((item) => extendedOf(item) === "required-json-text-plain").length },
        { value: "required-json-notext-described", count: all.filter((item) => extendedOf(item) === "required-json-notext-described").length },
        { value: "required-json-notext-plain", count: all.filter((item) => extendedOf(item) === "required-json-notext-plain").length },
        { value: "required-nojson-text-described", count: all.filter((item) => extendedOf(item) === "required-nojson-text-described").length },
        { value: "required-nojson-text-plain", count: all.filter((item) => extendedOf(item) === "required-nojson-text-plain").length },
        { value: "required-nojson-notext-described", count: all.filter((item) => extendedOf(item) === "required-nojson-notext-described").length },
        { value: "required-nojson-notext-plain", count: all.filter((item) => extendedOf(item) === "required-nojson-notext-plain").length },
        { value: "optional-json-text-described", count: all.filter((item) => extendedOf(item) === "optional-json-text-described").length },
        { value: "optional-json-text-plain", count: all.filter((item) => extendedOf(item) === "optional-json-text-plain").length },
        { value: "optional-json-notext-described", count: all.filter((item) => extendedOf(item) === "optional-json-notext-described").length },
        { value: "optional-json-notext-plain", count: all.filter((item) => extendedOf(item) === "optional-json-notext-plain").length },
        { value: "optional-nojson-text-described", count: all.filter((item) => extendedOf(item) === "optional-nojson-text-described").length },
        { value: "optional-nojson-text-plain", count: all.filter((item) => extendedOf(item) === "optional-nojson-text-plain").length },
        { value: "optional-nojson-notext-described", count: all.filter((item) => extendedOf(item) === "optional-nojson-notext-described").length },
        { value: "optional-nojson-notext-plain", count: all.filter((item) => extendedOf(item) === "optional-nojson-notext-plain").length },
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
      detailCategories: {
        requiredJsonText: all.filter((item) => detailOf(item) === "required-json-text").length,
        requiredJsonNoText: all.filter((item) => detailOf(item) === "required-json-notext").length,
        requiredNoJsonText: all.filter((item) => detailOf(item) === "required-nojson-text").length,
        requiredNoJsonNoText: all.filter((item) => detailOf(item) === "required-nojson-notext").length,
        optionalJsonText: all.filter((item) => detailOf(item) === "optional-json-text").length,
        optionalJsonNoText: all.filter((item) => detailOf(item) === "optional-json-notext").length,
        optionalNoJsonText: all.filter((item) => detailOf(item) === "optional-nojson-text").length,
        optionalNoJsonNoText: all.filter((item) => detailOf(item) === "optional-nojson-notext").length,
      },
      outputPortTypes: {
        text: all.filter((item) =>
          item.outputs.some((port) => port.type === "text"),
        ).length,
        json: all.filter((item) =>
          item.outputs.some((port) => port.type === "json"),
        ).length,
      },
    },
  };
}

const findModule = (moduleId: string) =>
  registry.find((item) => item.manifest.id === moduleId);

// ✅ ポート接続の検証
// 直列実行では「直前ノードの出力ポート」が次のノードの入力候補になる。
// knowledge / transform 系は text を素通しするため、出力に text を加える。
// output.markdown は answer の別名として summary / keywords / text も受け付ける。
export function validateRecipe(recipe: Recipe): string[] {
  const issues: string[] = [];
  if (!recipe?.nodes?.length) return ["recipe must contain at least one node"];
  if (new Set(recipe.nodes.map((node) => node.id)).size !== recipe.nodes.length)
    issues.push("node ids must be unique");
  let available = new Set(["text"]);
  for (const node of recipe.nodes) {
    const module = findModule(node.moduleId);
    if (!module) issues.push(`unknown module: ${node.moduleId}`);
    if (node.config && JSON.stringify(node.config).length > 32_000)
      issues.push(`config too large: ${node.id}`);
    // 🔀 条件分岐の設定は実行前に検証し、不正な演算子や長すぎる
    // 正規表現を実行時まで持ち越さない。
    if (node.moduleId === "control.branch") {
      const config = (node.config ?? {}) as BranchConfig;
      if (
        config.operator !== undefined &&
        !branchOperators.includes(config.operator)
      )
        issues.push(`${node.id}: unknown branch operator ${config.operator}`);
      if (config.value !== undefined && typeof config.value !== "string")
        issues.push(`${node.id}: branch value must be a string`);
      if (
        config.operator === "matches" &&
        typeof config.value === "string" &&
        config.value.length > 200
      )
        issues.push(`${node.id}: branch pattern too long`);
      for (const key of ["whenTrue", "whenFalse"] as const) {
        if (config[key] !== undefined && typeof config[key] !== "string")
          issues.push(`${node.id}: branch ${key} must be a string`);
      }
    }
    // 🌐 外部データ取得の URL は実行前に静的検証する。
    // 許可ドメインと宛先アドレスの判定は実行時が正。
    if (node.moduleId === "knowledge.fetch") {
      for (const issue of validateFetchUrl(
        (node.config as FetchConfig | undefined)?.url,
      ))
        issues.push(`${node.id}: ${issue}`);
    }
    if (!module) continue;
    for (const port of module.manifest.inputs.filter(
      (input) => input.required,
    )) {
      const outputAlias =
        module.manifest.id === "output.markdown" &&
        ["answer", "summary", "keywords", "text"].some((alias) =>
          available.has(alias),
        );
      if (!available.has(port.name) && !outputAlias)
        issues.push(`${node.id}: missing input port ${port.name}`);
    }
    available = new Set(module.manifest.outputs.map((output) => output.name));
    if (
      module.manifest.category === "knowledge" ||
      module.manifest.category === "transform"
    )
      available.add("text");
  }
  return issues;
}

// 📌 ▶️ レシピ実行
export async function executeRecipe(
  recipe: Recipe,
  initial: Record<string, ModuleValue>,
  signal?: AbortSignal,
): Promise<RecipeResult> {
  if (
    !recipe ||
    !Array.isArray(recipe.nodes) ||
    recipe.nodes.length === 0 ||
    recipe.nodes.length > 24
  )
    throw new Error("Recipe must contain between 1 and 24 nodes");
  const validationIssues = validateRecipe(recipe);
  if (validationIssues.length)
    throw new Error(`Invalid recipe: ${validationIssues.join("; ")}`);
  let value = initial;
  let mode: "demo" | "llm" = "demo";
  const steps: ModuleStep[] = [];
  for (const node of recipe.nodes) {
    // ⏱️ ノードの合間でも中断を確認する（信号を見ないモジュールが
    // 続いても、キャンセル・タイムアウト後に次へ進まない）。
    if (signal?.aborted)
      throw signal.reason instanceof Error
        ? signal.reason
        : new Error("Job cancelled");
    const module = findModule(node.moduleId);
    if (!module) throw new Error(`Unknown module: ${node.moduleId}`);
    const started = Date.now();
    const input = value;
    const result = await module.run(input, node.config || {}, signal);
    value = result.output;
    if (result.mode) mode = result.mode;
    steps.push({
      nodeId: node.id,
      moduleId: node.moduleId,
      input,
      output: result.output,
      durationMs: Date.now() - started,
    });
  }
  return { output: value, steps, mode };
}
