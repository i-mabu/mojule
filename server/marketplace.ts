// 🏪 マーケットプレイスのカタログ
// 登録済みモジュールを配布メタデータ付きで公開する静的カタログ。
// 検索は ID・名前・説明・作者・タグを対象にした部分一致で行う。

import type { MarketplaceModule } from "../shared/marketplace";

const SAMPLES = "https://github.com/mojuleagent/mojule-sample-modules";
const CORE = "https://github.com/mojuleagent/mojule";

const catalog: MarketplaceModule[] = [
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

export function searchMarketplace(query = "", category = "") {
  const normalized = query.trim().toLowerCase();
  return catalog.filter((item) => {
    const matchesCategory = !category || item.category === category;
    const haystack = [
      item.id,
      item.name,
      item.description,
      item.author,
      ...item.tags,
    ]
      .join(" ")
      .toLowerCase();
    return matchesCategory && (!normalized || haystack.includes(normalized));
  });
}
