// 🌐 英語辞書（共通・見出し・レシピビルダー）
// 日本語原文をキーにし、英語表示のときだけ差し替える。
// 項目の追加・変更は該当する分割先で行う。

export const englishCommon: Record<string, string> = {
  // 📌 共通・見出しまわり
  "表示言語": "Language",
  "テーマ": "Theme",
  "表示密度": "Density",
  "ゆったり": "Spacious",
  "標準": "Standard",
  "コンパクト": "Compact",
  "ショートカット": "Shortcuts",
  "キーボードショートカット": "Keyboard shortcuts",
  "ショートカット一覧を開く": "Open the shortcut list",
  "ショートカット一覧を閉じる": "Close the shortcut list",
  "閉じる": "Close",
  "本文へスキップ": "Skip to main content",
  "表示設定": "Display settings",
  "ホーム画面に追加": "Add to Home Screen",
  "完了通知を有効化": "Enable completion notifications",
  "完了通知オン": "Completion notifications on",
  "完了通知がブロックされています": "Completion notifications are blocked",
  "完了通知は未対応": "Completion notifications unavailable",
  "画面を離れている間に実行が終わったらブラウザ通知で知らせます":
    "Notify in the browser when a run finishes while you are away from this screen",
  "レシピの実行が完了しました": "Recipe run completed",
  "レシピの実行が失敗しました": "Recipe run failed",
  "レシピの実行がキャンセルされました": "Recipe run cancelled",
  "接続が切れています。編集と下書きの自動保存は続けられますが、保存・実行・一覧の更新は接続が戻るまでできません。":
    "You are offline. You can keep editing and drafts will still autosave, but saving, running, and refreshing lists need a connection.",
  "接続を確認しています…": "Checking the connection…",
  "接続が戻りました。一覧を読み直しています。":
    "Connection restored. Refreshing the lists.",
  "再試行": "Retry",
  "レシピ作成": "Recipe builder workspace",
  "{moduleId}を追加": "Add {moduleId}",
  "{moduleId}をレシピに追加": "Add {moduleId} to the recipe",
  "{moduleId}を上へ移動": "Move {moduleId} up",
  "{moduleId}を下へ移動": "Move {moduleId} down",
  "ジョブの進捗": "Job progress",
  "実行履歴をJSONで書き出し": "Export run history as JSON",
  "実行履歴をCSVで書き出し": "Export run history as CSV",
  "入力中は通常のキー入力を優先し、Ctrl / Cmd 付きの実行・保存と、レシピ編集欄での取り消し・やり直しだけが効きます。":
    "While typing, normal key input takes priority; only Ctrl / Cmd run and save shortcuts and undo/redo in recipe editor fields work.",
  "レシピ編集を取り消す": "Undo recipe edit",
  "レシピ編集をやり直す": "Redo recipe edit",
  "取り消し": "Undo",
  "やり直し": "Redo",
  "下書きを破棄": "Discard draft",
  "ブラウザ内の下書きを復元しました（{time}に自動保存）。保存済みレシピは変更されていません。":
    "Restored the draft stored in this browser (autosaved at {time}). Saved recipes were not changed.",
  "下書きを自動保存しました（{time}）。このブラウザ内だけに保存され、再読み込み時に復元されます。":
    "Draft autosaved ({time}). It is stored only in this browser and will be restored on reload.",
  "下書きを自動保存しています…": "Autosaving draft…",
  "保存されていた下書きを復元できなかったため破棄しました。":
    "The stored draft could not be restored and was discarded.",
  "下書きを自動保存できませんでした。このブラウザでは復元できません。":
    "The draft could not be autosaved. It cannot be restored in this browser.",
  "未保存の下書きはありません。下書きはこのブラウザ内だけに自動保存されます。":
    "No unsaved draft. Drafts are autosaved only in this browser.",
  "レシピを実行": "Run recipe",
  "バックグラウンド実行": "Run in background",
  "レシピを保存": "Save recipe",
  "メッセージへ移動": "Go to the message",
  "保存済みレシピ検索へ移動": "Go to saved recipe search",
  "実行履歴検索へ移動": "Go to run history search",
  "テーマを切り替える": "Toggle the theme",
  "表示密度を切り替える": "Cycle the display density",
  "表示言語を切り替える": "Toggle the display language",
  "ライト": "Light",
  "ダーク": "Dark",
  "AIを、": "Turn AI into a ",
  "組み合わせる": "composable",
  "システムへ。": " system.",
  "知識・機能・推論を小さなモジュールとして扱い、目的に合わせてレシピを組み替える独立型エージェントです。":
    "A standalone agent that treats knowledge, functions, and reasoning as small modules and recombines them into recipes for each purpose.",
  "モジュールを追加してください": "Add a module to get started",
  "レジストリの「追加」ボタンから、実行順にモジュールを組み合わせられます。":
    "Use the Add buttons in the registry to combine modules in execution order.",
  "追加": "Add",
  "保存": "Save",
  "検索": "Search",
  "取得": "Load",
  "失効": "Revoke",
  "削除": "Delete",
  "登録": "Register",
  "復元": "Restore",
  "発行": "Issue",
  "有効化": "Enable",
  "無効化": "Disable",
  "複製": "Duplicate",
  "書き出し": "Export",
  "全体": "Total",
  "帰属なし": "Unattributed",
  "外部": "External",
  "同梱": "Bundled",
  "成功": "Success",
  "失敗": "Failed",
  "完了": "Completed",
  "キャンセル": "Cancelled",
  "見送り": "Skipped",
  "メンバー": "Member",
  "セッション": "Session",
  "現在のセッション": "Current session",
  "現在のパスワード": "Current password",
  "ローカル操作": "Local operation",
  "独立動作：Node.js + Express + Vite React ／ モジュールを追加してレシピを組み替えられます":
    "Standalone: Node.js + Express + Vite React / Add modules to recombine recipes",

  // 📌 初期入力とモジュール説明
  "mojuleagentの考え方を一文で説明してください。":
    "Explain the idea behind mojuleagent in one sentence.",
  "このAIはモジュールを組み合わせて動作します。":
    "This AI works by combining modules.",
  "質問": "question",
  "質問として丁寧に答えてください: {text}":
    "Please answer politely as a question: {text}",
  "ブラウザで作成したレシピ": "Recipe created in the browser",
  "入力": "Input",
  "知識": "Knowledge",
  "推論": "Reasoning",
  "出力": "Output",
  "ユーザーの指示を受け取る": "Receives the user's instruction",
  "背景コンテキストを追加する": "Adds background context",
  "LLMまたはデモエンジンで回答する": "Answers with an LLM or the demo engine",
  "結果を表示用テキストにする": "Turns the result into display text",
  "メッセージをレシピへ渡します。": "Passes the message to the recipe.",
  "ユーザーの指示をレシピへ渡します。":
    "Passes the user's instruction to the recipe.",
  "固定コンテキストを追加します。": "Adds fixed context.",
  "背景コンテキストを追加します。": "Adds background context.",
  "接続済みLLMまたはデモエンジンで回答します。":
    "Answers with the connected LLM or the demo engine.",
  "回答を表示用テキストにします。": "Turns the answer into display text.",
  "入力文の先頭文を使う決定的な要約です。":
    "A deterministic summary using the first sentence of the input.",
  "入力から簡易キーワードを抽出します。":
    "Extracts simple keywords from the input.",
  "設定した用語集を入力へ付加します。":
    "Appends the configured glossary to the input.",
  "条件で真/偽を判定し、後段へ流すテキストを切り替えます。":
    "Evaluates a condition as true/false and switches the text passed onward.",
  "許可ドメインの URL からテキストを取得し、入力へ付加します。":
    "Fetches text from an allowed-domain URL and appends it to the input.",

  // 📌 レシピビルダー
  "レシピ名": "Recipe name",
  "レシピタグ": "Recipe tags",
  "タグ（カンマ区切り）": "Tags (comma-separated)",
  "実行タイムアウト（秒）": "Run timeout (seconds)",
  "タイムアウト秒（空欄=既定、0=無制限）":
    "Timeout in seconds (blank = default, 0 = unlimited)",
  "上へ": "Move up",
  "下へ": "Move down",
  "{moduleId}を削除": "Remove {moduleId}",
  "条件分岐: 入力に含まれる文字列": "Branch: text contained in the input",
  "真のときに流すテキスト": "Text passed when true",
  "偽のときに流すテキスト": "Text passed when false",
  "外部データ取得: URL（許可ドメインのみ）":
    "External fetch: URL (allowed domains only)",
  "知識モジュールのコンテキスト": "Knowledge module context",
  "メッセージ": "Message",
  "初期化": "Reset",
  "実行中…": "Running…",
  "実行中": "Running",
  "APIキー": "API key",
  "実行結果": "Result",

};
