// 🧩 モジュールとレシピの型定義
// API と UI の両方が参照する契約の正本。
// モジュールは Manifest（入力・出力ポートの宣言）とハンドラーで構成し、
// レシピはモジュールを直列に並べたノード列として表現する。

export type ModuleCategory =
  | "input"
  | "knowledge"
  | "reasoning"
  | "transform"
  | "control"
  | "output";

// 🔀 条件分岐モジュール（control.branch）の設定。
// 直列レシピの中で条件を評価し、真/偽で後段へ流すテキストを切り替える。
// whenTrue / whenFalse は {text} を元のテキストに置き換えるテンプレートで、
// 空文字なら元のテキストをそのまま流す。
export type BranchOperator =
  | "contains"
  | "not-contains"
  | "equals"
  | "starts-with"
  | "ends-with"
  | "matches";

export type BranchConfig = {
  operator?: BranchOperator;
  value?: string;
  whenTrue?: string;
  whenFalse?: string;
};

// 🌐 外部データ取得モジュール（knowledge.fetch）の設定。
// url のテキストを取得し、入力の前に知識として付加する。
// 取得できるドメインはサーバー側の許可リストで制限する。
export type FetchConfig = {
  url?: string;
};

// 📦 モジュール間を受け渡す値。ポートの値は基本的にテキストだが、
// 将来の JSON ポートに備えて構造化された値も許容する。
export type ModuleValue =
  | string
  | number
  | boolean
  | null
  | Record<string, unknown>;

export type ModulePort = {
  name: string;
  type: "text" | "json";
  required?: boolean;
  description: string;
};

export type ModuleManifest = {
  id: string;
  name: string;
  version: string;
  category: ModuleCategory;
  description: string;
  inputs: ModulePort[];
  outputs: ModulePort[];
};

export type RecipeNode = {
  id: string;
  moduleId: string;
  config?: Record<string, unknown>;
};

export type Recipe = {
  id: string;
  name: string;
  description: string;
  // 🏷️ 整理・検索用のタグ。省略時は空として扱う（旧形式との互換）。
  tags?: string[];
  // ⏱️ 実行全体のタイムアウト（ミリ秒）。省略時はサーバー既定
  // （MOJULE_RUN_TIMEOUT_MS、既定 0 = 無制限）に従い、0 は
  // レシピ側で明示的に無制限にする指定。
  timeoutMs?: number;
  nodes: RecipeNode[];
};

// 📜 実行結果にはノードごとの入出力と所要時間を含め、
// 履歴画面や契約テストから内訳を検証できるようにする。
export type ModuleStep = {
  nodeId: string;
  moduleId: string;
  input: Record<string, ModuleValue>;
  output: Record<string, ModuleValue>;
  durationMs: number;
};

export type RecipeResult = {
  output: Record<string, ModuleValue>;
  steps: ModuleStep[];
  mode: "demo" | "llm";
};
