// ==========================================
// 🧩 モジュールとレシピの型定義
// ==========================================
// API と UI の両方が参照する契約の正本。
// モジュールは Manifest（入力・出力ポートの宣言）とハンドラーで構成し、
// レシピはモジュールを直列に並べたノード列として表現する。

export type ModuleCategory =
  | "input"
  | "knowledge"
  | "reasoning"
  | "transform"
  | "output";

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
