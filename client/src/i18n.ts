// 🌐 画面の表示言語（日本語／英語）
// 切替は画面側だけで完結し、API 契約は変えない。日本語原文を
// キーにし、英語表示のときだけ辞書で差し替える。辞書に無い文言
// （サーバー応答・利用者データ・外部カタログ等）は原文のまま出す。
// 既定は従来どおり日本語で、選択はこのブラウザにだけ保存する。

export type Locale = "ja" | "en";

// 💾 表示言語の保存キー（ブラウザの localStorage のみ）。
export const localeStorageKey = "mojule.locale";

// 📌 保存済みの選択が英語のときだけ英語にし、それ以外は従来の日本語。
export function initialLocale(): Locale {
  try {
    return window.localStorage.getItem(localeStorageKey) === "en"
      ? "en"
      : "ja";
  } catch {
    return "ja";
  }
}

// 📖 英語辞書。{name} 形式は呼び出し側の値で差し替える。
const english: Record<string, string> = {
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

  // 📌 実行履歴・ジョブ履歴
  "履歴検索": "Search history",
  "キーワードで検索…": "Search by keyword…",
  "成否": "Status",
  "成否すべて": "All statuses",
  "モード": "Mode",
  "モードすべて": "All modes",
  "デモ": "Demo",
  "実行者の種別": "Actor kind",
  "実行者すべて": "All actors",
  "定期実行": "Schedule",
  "未ログイン": "Anonymous",
  "不明（旧履歴）": "Unknown (legacy history)",
  "実行者検索": "Search actors",
  "実行者名・接頭辞…": "Actor name or prefix…",
  "起動経路": "Source",
  "経路すべて": "All sources",
  "通常実行": "Direct run",
  "エラー種別": "Error kind",
  "エラー種別すべて": "All error kinds",
  "タイムアウト": "Timeout",
  "同時実行上限": "Concurrency limit",
  "履歴の並び順": "History order",
  "新しい順": "Newest first",
  "古い順": "Oldest first",
  "開始日": "Start date",
  "終了日": "End date",
  "保持: {limit} / {days}{pruned}": "Retention: {limit} / {days}{pruned}",
  "終了済みジョブの保持: {limit} / {days}{pruned}":
    "Finished job retention: {limit} / {days}{pruned}",
  "最新 {count} 件まで": "latest {count} entries",
  "件数無制限": "no count limit",
  "{days} 日間": "{days} days",
  "期間無制限": "no age limit",
  "（整理で累計 {count} 件を削除済み）":
    " ({count} entries pruned so far)",
  "実行履歴はここに表示されます。": "Run history will appear here.",
  "レシピで絞り込み": "Filter by recipe",
  "レシピすべて": "All recipes",
  "レシピ版": "Recipe version",
  "版": "Version",
  "所要時間の下限（ミリ秒）": "Minimum duration (ms)",
  "所要時間の上限（ミリ秒）": "Maximum duration (ms)",
  "所要時間 ≥ ms": "Duration ≥ ms",
  "所要時間 ≤ ms": "Duration ≤ ms",
  "期間のプリセット": "Period preset",
  "期間プリセット": "Period preset",
  "今日": "Today",
  "過去7日": "Last 7 days",
  "過去30日": "Last 30 days",
  "期間すべて": "All periods",
  "条件をクリア": "Clear filters",
  "開始日は終了日以前にしてください。":
    "The start date must be on or before the end date.",
  "所要時間の下限は上限以下にしてください。":
    "The minimum duration must not exceed the maximum duration.",
  "条件に合う実行履歴はありません。": "No runs match the filters.",
  "さらに表示": "Show more",
  "読み込み中…": "Loading…",
  "（タイムアウト）": " (timeout)",
  "（同時実行上限）": " (concurrency limit)",
  "（失敗）": " (failed)",
  "（定期実行）": " (schedule)",
  "ジョブ状態": "Job status",
  "状態すべて": "All statuses",
  "実行待ち": "Queued",
  "ジョブ履歴は「取得」で表示されます（完了・失敗・キャンセルは再起動後も残ります）。":
    "Job history appears when you load it (completed, failed, and cancelled jobs survive restarts).",

  // 📌 保存済みレシピ・版履歴
  "レシピ検索": "Search recipes",
  "キーワードで検索": "Search by keyword",
  "タグで絞り込み": "Filter by tag",
  "すべてのタグ": "All tags",
  "お気に入りだけ表示": "Show favorites only",
  "お気に入りだけ": "Favorites only",
  "レシピファイル": "Recipe file",
  "レシピを取り込む": "Import recipe",
  "使用モジュールで絞り込み": "Filter by module used",
  "モジュールすべて": "All modules",
  "モジュール検索": "Search modules",
  "カテゴリで絞り込み": "Filter by category",
  "カテゴリすべて": "All categories",
  "編集中のモジュールだけ表示": "Show only modules in the current recipe",
  "編集中だけ": "In recipe only",
  "モジュールの並び順": "Module sort order",
  "登録順": "Registry order",
  "カタログ順": "Catalog order",
  "カテゴリ順": "Category order",
  "IDの昇順": "ID ascending",
  "条件に合うモジュールはありません。": "No modules match the filters.",
  "ワークスペースのメンバーを名前・メール・ロール・参加期間で絞り込めます。":
    "Filter workspace members by name, email, role, and joined period.",
  "メンバー検索": "Search members",
  "名前・メール・ID…": "Name, email, or ID…",
  "メンバーのロールで絞り込み": "Filter members by role",
  "メンバーの並び順": "Member sort order",
  "参加の古い順": "Oldest joined first",
  "参加の新しい順": "Newest joined first",
  "メールの昇順": "Email ascending",
  "ロール順": "Role order",
  "メンバーの参加期間プリセット": "Member joined period preset",
  "参加期間プリセット": "Joined period preset",
  "メンバー参加開始日": "Member joined from",
  "メンバー参加終了日": "Member joined to",
  "メンバーを検索": "Search members",
  "メンバー一覧を取得できませんでした": "Could not load members",
  "メンバー一覧の取得に失敗しました": "Failed to load members",
  "条件に合うメンバーはいません。": "No members match the filters.",
  "メンバーはまだいません。": "No members yet.",
  "参加: {date}": "Joined: {date}",
  "{shown} 件を表示（条件一致 {total} 件 / 全 {totalAll} 件）":
    "Showing {shown} ({total} matching / {totalAll} total)",
  "出所で絞り込み": "Filter by source",
  "出所すべて": "All sources",
  "追加可否で絞り込み": "Filter by availability",
  "追加可否すべて": "Any availability",
  "レシピに追加できるもの": "Can be added to a recipe",
  "メタデータのみ": "Metadata only",
  "レシピの並び順": "Recipe sort order",
  "お気に入り優先": "Favorites first",
  "更新の新しい順": "Recently updated",
  "更新の古い順": "Least recently updated",
  "名前の昇順": "Name ascending",
  "名前の降順": "Name descending",
  "ステップの少ない順": "Fewest steps",
  "ステップの多い順": "Most steps",
  "更新期間のプリセット": "Updated period preset",
  "更新期間プリセット": "Updated period preset",
  "更新開始日": "Updated from",
  "更新終了日": "Updated to",
  "ステップ数の下限": "Minimum steps",
  "ステップ数の上限": "Maximum steps",
  "ステップ ≥": "Steps ≥",
  "ステップ ≤": "Steps ≤",
  "タグの有無": "Tag presence",
  "タグの有無すべて": "Any tag presence",
  "タグあり": "With tags",
  "タグなし": "Without tags",
  "タイムアウト設定": "Timeout setting",
  "タイムアウトすべて": "Any timeout setting",
  "タイムアウト指定あり": "Timeout set",
  "タイムアウト無制限のみ": "No timeout only",
  "サーバー既定のみ": "Server default only",
  "更新開始日は更新終了日以前にしてください。":
    "The updated-from date must be on or before the updated-to date.",
  "ステップ数の下限は上限以下にしてください。":
    "The minimum steps must not exceed the maximum steps.",
  "表示 {visible} / 該当 {total} 件（全 {all} 件）":
    "Showing {visible} / {total} matching ({all} total)",
  "条件に合うレシピはありません。": "No recipes match the conditions.",
  "保存したレシピはここに表示されます。": "Saved recipes will appear here.",
  " · タイムアウト無制限": " · no timeout",
  " · タイムアウト {seconds}秒": " · timeout {seconds}s",
  "{name}をお気に入りから外す": "Remove {name} from favorites",
  "{name}をお気に入りにする": "Add {name} to favorites",
  "★ お気に入り": "★ Favorite",
  "☆ お気に入り": "☆ Favorite",
  "版履歴対象レシピ": "Recipe for version history",
  "保存済みレシピを選択…": "Select a saved recipe…",
  "このレシピの版履歴はまだありません。":
    "This recipe has no version history yet.",
  "（現在）": " (current)",
  "（v{version} から復元）": " (restored from v{version})",
  "この版へ復元": "Restore this version",

  // 📌 Webhook トリガー・スケジュール
  "トリガー対象レシピ": "Recipe for triggers",
  "トリガー名": "Trigger name",
  "トリガー名（例: 外部サービス連携）":
    "Trigger name (e.g. external service)",
  "トークンを発行": "Issue token",
  "発行しました。トークンはこの画面でしか表示されません: ":
    "Issued. The token is shown only on this screen: ",
  "実行先: ": "Endpoint: ",
  "（Authorization: Bearer <トークン>、ボディは { message } か任意の JSON）":
    " (Authorization: Bearer <token>, body is { message } or any JSON)",
  "このレシピのトリガーはまだありません。":
    "This recipe has no triggers yet.",
  "（失効済み）": " (revoked)",
  " · 最終利用 {date}": " · last used {date}",
  "スケジュール対象レシピ": "Recipe for schedules",
  "スケジュール名": "Schedule name",
  "スケジュール名（例: 毎時の確認）": "Schedule name (e.g. hourly check)",
  "定期実行の入力": "Scheduled run input",
  "実行時の入力メッセージ": "Input message for each run",
  "実行間隔（分）": "Interval (minutes)",
  "このレシピのスケジュールはまだありません。":
    "This recipe has no schedules yet.",
  "（無効）": " (disabled)",
  "{minutes} 分ごと · 次回 {date}": "every {minutes} min · next {date}",
  " · 最終実行 {date}": " · last run {date}",

  // 📌 API キー
  "API キーごとにスコープ（権限範囲）を指定して発行できます。 読み取り（read）・実行（run）・書き込み（write）・管理（admin）の 4 種で、run / write は read を含み、admin は全権です。 スコープ未指定で発行した従来のキーは全権のままです。 レート制限（1 分あたりの回数、1〜10000）を指定したキーだけに キー単位の上限が付き、空欄と従来のキーは制限なしです。 生のキーは発行直後だけ表示されます。":
    "Issue API keys with a scope (permission range) for each key. There are four scopes — read, run, write, and admin; run and write include read, and admin is full access. Legacy keys issued without a scope keep full access. Only keys with a rate limit (requests per minute, 1–10000) get a per-key limit; blank and legacy keys are unlimited. The raw key is shown only right after issuing.",
  "読み取り（read）": "Read (read)",
  "実行（run、読み取り含む）": "Run (run, includes read)",
  "書き込み（write、読み取り含む）": "Write (write, includes read)",
  "管理（admin、全権）": "Admin (admin, full access)",
  "APIキー名": "API key name",
  "キー名": "Key name",
  "APIキーのレート制限（1分あたり、空欄は制限なし）":
    "API key rate limit (per minute, blank = unlimited)",
  "上限/分（空欄は制限なし）": "Limit/min (blank = unlimited)",
  "一覧を表示": "Show list",
  "発行しました（この表示だけです）: ": "Issued (shown only here): ",
  "スコープ: {scopes}": "scopes: {scopes}",
  "上限 {count} 回/分": "limit {count}/min",
  "レート制限なし": "no rate limit",
  " · 失効済み": " · revoked",
  "発行 {date}": "issued {date}",
  "APIキー検索": "Search API keys",
  "名前・接頭辞・ID・スコープ…": "Name, prefix, ID, or scope…",
  "APIキーのスコープで絞り込み": "Filter API keys by scope",
  "スコープすべて": "All scopes",
  "APIキーの状態で絞り込み": "Filter API keys by status",
  "有効": "Active",
  "失効済み": "Revoked",
  "APIキーのレート制限で絞り込み": "Filter API keys by rate limit",
  "レート制限すべて": "Any rate limit",
  "レート制限あり": "With rate limit",
  "APIキーの並び順": "API key sort order",
  "発行の古い順": "Oldest issued first",
  "発行の新しい順": "Newest issued first",
  "最終利用の新しい順": "Most recently used first",
  "最終利用の古い順": "Least recently used first",
  "APIキーの発行期間プリセット": "API key issued period preset",
  "発行期間プリセット": "Issued period preset",
  "APIキー発行開始日": "API keys issued from",
  "APIキー発行終了日": "API keys issued to",
  "APIキーを検索": "Search API keys",
  "条件に合うAPIキーはありません。": "No API keys match the filters.",
  "APIキーはまだありません。": "No API keys yet.",
  "レート制限は 1〜10000 の整数で指定してください。":
    "Specify the rate limit as an integer from 1 to 10000.",

  // 📌 セッション・二要素認証
  "ログイン中の自分のセッションを確認・失効できます。 パスワードを変更すると、現在のセッション以外はすべて失効します。 API キーではセッション管理とパスワード変更はできません。":
    "Review and revoke your own login sessions. Changing your password revokes every session except the current one. Session management and password changes are not available with an API key.",
  "セッションを表示": "Show sessions",
  "他のセッションをすべて失効": "Revoke all other sessions",
  "新しいパスワード": "New password",
  "新しいパスワード（8 文字以上）": "New password (8+ characters)",
  "パスワードを変更": "Change password",
  "User-Agent 不明": "Unknown user agent",
  "発行 {date} · ": "issued {date} · ",
  "最終利用 {date} · ": "last used {date} · ",
  "有効期限 {date}": "expires {date}",
  "有効期限は発行から {days} 日です（{count} 件）":
    "Sessions expire {days} days after issue ({count} sessions)",
  "他のセッション {count} 件を失効しました":
    "Revoked {count} other sessions",
  "パスワードを変更し、他のセッション {count} 件を失効しました":
    "Password changed; revoked {count} other sessions",
  "認証アプリの 6 桁コード（TOTP）による二要素認証を任意で 有効化できます。有効化後はログイン時にパスワードへ加えて コード（または 1 回限りのリカバリーコード）が必要です。 秘密鍵とリカバリーコードは発行直後だけ表示されます。 API キーでは設定・無効化はできません。":
    "Optionally enable two-factor authentication with a 6-digit code (TOTP) from an authenticator app. Once enabled, login requires a code (or a one-time recovery code) in addition to your password. The secret key and recovery codes are shown only right after issuing. Setup and disabling are not available with an API key.",
  "状態を表示": "Show status",
  "二要素認証用の現在のパスワード": "Current password for two-factor auth",
  "二要素認証コード": "Two-factor code",
  "6 桁コード／リカバリーコード": "6-digit code / recovery code",
  "設定を開始": "Start setup",
  "リカバリーコードを再発行": "Regenerate recovery codes",
  "秘密鍵: ": "Secret key: ",
  "登録 URI: ": "Enrollment URI: ",
  "リカバリーコード: ": "Recovery codes: ",
  "有効です（リカバリーコード残り {count} 件）":
    "Enabled ({count} recovery codes remaining)",
  "無効です": "Disabled",
  "認証アプリへ秘密鍵を登録し、表示された 6 桁コードで有効化してください。秘密鍵はこの画面を離れると再表示されません。":
    "Register the secret key in your authenticator app and enable it with the 6-digit code shown there. The secret key cannot be shown again after leaving this screen.",
  "有効化しました。リカバリーコードはこの画面で一度だけ表示されます。安全な場所へ保管してください。":
    "Enabled. The recovery codes are shown only once on this screen. Store them somewhere safe.",
  "無効化しました。": "Disabled.",
  "リカバリーコードを再発行しました。古いコードは無効です。この画面で一度だけ表示されます。":
    "Recovery codes regenerated. The old codes are invalid. They are shown only once on this screen.",

  // 📌 バックアップ・利用状況・監査ログ
  "レシピ（版履歴含む）・スケジュール・実行履歴・メンバー情報を JSON で書き出します。パスワード・セッション・招待・API キー・Webhook トリガーは含まれず、復元後も再発行が必要です。 復元したスケジュールは無効化された状態で取り込まれます。":
    "Exports recipes (including version history), schedules, run history, and member information as JSON. Passwords, sessions, invitations, API keys, and webhook triggers are not included and must be reissued after a restore. Restored schedules are imported disabled.",
  "バックアップをダウンロード": "Download backup",
  "バックアップファイル": "Backup file",
  "復元モード": "Restore mode",
  "既存を残す（skip）": "Keep existing (skip)",
  "既存を上書き（overwrite）": "Overwrite existing (overwrite)",
  "復元しました（レシピ: 追加 {recipesImported} / 上書き {recipesOverwritten} / 見送り {recipesSkipped}、スケジュール: 追加 {schedulesImported} / 上書き {schedulesOverwritten} / 見送り {schedulesSkipped}（すべて無効化済み）、履歴: 追加 {runsImported} / 上書き {runsOverwritten} / 見送り {runsSkipped}、不正項目 {rejected} 件は取り込んでいません）。メンバー・API キー・トリガーは復元されません。":
    "Restored (recipes: added {recipesImported} / overwritten {recipesOverwritten} / skipped {recipesSkipped}; schedules: added {schedulesImported} / overwritten {schedulesOverwritten} / skipped {schedulesSkipped} (all disabled); history: added {runsImported} / overwritten {runsOverwritten} / skipped {runsSkipped}; {rejected} invalid entries were not imported). Members, API keys, and triggers are not restored.",
  "実行履歴を基に、メンバー別・API キー別の利用状況（回数・成否・成功率・平均所要時間）を集計します。 期間を指定でき、Webhook・定期実行・未ログイン・帰属不明の実行は 内訳として分けて表示します。トークン等の秘密情報は記録しません。":
    "Aggregates usage by member and API key (count, success/failure, success rate, average duration) from run history. You can specify a period; webhook, schedule, anonymous, and unattributed runs are shown as a separate breakdown. Secrets such as tokens are never recorded.",
  "集計開始日時": "Aggregation start",
  "集計終了日時": "Aggregation end",
  "利用状況を表示": "Show usage",
  "全 {count} 回の実行を集計しました": "Aggregated {count} runs in total",
  "{total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）":
    "{total} runs (success {success} / failed {failed} · success rate {rate}% · average {average}ms)",
  "メンバー · {total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）":
    "Member · {total} runs (success {success} / failed {failed} · success rate {rate}% · average {average}ms)",
  "API キー · {total} 回（成功 {success} / 失敗 {failed} · 成功率 {rate}% · 平均 {average}ms）":
    "API key · {total} runs (success {success} / failed {failed} · success rate {rate}% · average {average}ms)",
  "{total} 回（{breakdown}）": "{total} runs ({breakdown})",
  "メンバー変更・招待、API キーと Webhook トリガーの発行・失効、スケジュール変更、バックアップの書き出し・復元、 レシピの削除・復元・複製・ピン留め・書き出し・取り込みを記録します（最新 1000 件まで）。トークンやパスワードは記録しません。":
    "Records member changes and invitations, API key and webhook trigger issuing/revoking, schedule changes, backup export/restore, and recipe deletion, restore, duplication, pinning, export, and import (latest 1000 entries). Tokens and passwords are never recorded.",
  "監査ログ検索": "Search audit log",
  "操作・対象・補足で検索…": "Search by action, target, or detail…",
  "監査ログの操作分類": "Audit log action group",
  "分類すべて": "All groups",
  "トリガー": "Triggers",
  "スケジュール": "Schedules",
  "バックアップ": "Backup",
  "レシピ": "Recipes",
  "認証": "Authentication",
  "監査ログの操作者検索": "Search audit log actors",
  "操作者名・ID…": "Actor name or ID…",
  "監査ログの操作者ロール": "Audit log actor role",
  "ロールすべて": "All roles",
  "監査ログ開始日": "Audit log start date",
  "監査ログ終了日": "Audit log end date",
  "監査ログの並び順": "Audit log order",
  "監査ログを検索": "Search audit log",
  "監査ログの操作種別": "Audit log action",
  "操作すべて": "All actions",
  "監査ログの対象検索": "Search audit log targets",
  "対象ID・メール…": "Target ID or email…",
  "監査ログの期間プリセット": "Audit log period preset",
  "条件に合う監査ログはありません。": "No audit log entries match the filters.",
  "監査ログはまだありません。": "No audit log entries yet.",
  "{shown} 件を表示（条件一致 {total} 件）":
    "Showing {shown} entries ({total} matching)",

  // 📌 マーケットプレイス
  "マーケットプレイス検索": "Search marketplace",
  "モジュールを検索…": "Search modules…",
  "外部カタログから {count} 件を表示中{rejected}。外部項目はメタデータ表示のみで、コードは実行しません。":
    "Showing {count} entries from the external catalog{rejected}. External entries are metadata only; no code is executed.",
  "（不正な {count} 件は取り込んでいません）":
    " ({count} invalid entries were not imported)",
  "外部カタログを取得できなかったため、同梱カタログのみ表示しています。":
    "The external catalog could not be fetched, so only the bundled catalog is shown.",
  "レシピに追加": "Add to recipe",
  "メタデータのみ（未対応モジュール）": "Metadata only (unsupported module)",

  // 📌 状態メッセージとエラー（画面側で組み立てる分）
  "レシピを保存できませんでした": "Could not save the recipe",
  "レシピ保存に失敗しました": "Failed to save the recipe",
  "複製できませんでした": "Could not duplicate the recipe",
  "複製に失敗しました": "Failed to duplicate the recipe",
  "ピン留めできませんでした": "Could not pin the recipe",
  "ピン留めに失敗しました": "Failed to pin the recipe",
  "レシピファイルが JSON ではありません": "The recipe file is not JSON",
  "取り込めませんでした": "Could not import the recipe",
  "取り込みました。ID が既存と重なったため {sourceId} から {recipeId} へ改名しています。トリガーとスケジュールは含まれていません。":
    "Imported. The ID collided with an existing recipe, so it was renamed from {sourceId} to {recipeId}. Triggers and schedules are not included.",
  "取り込みました（{recipeId}）。トリガーとスケジュールは含まれていません。":
    "Imported ({recipeId}). Triggers and schedules are not included.",
  "取り込みに失敗しました": "Failed to import the recipe",
  "レシピを読み込めませんでした": "Could not load the recipe",
  "レシピ読込に失敗しました": "Failed to load the recipe",
  "版履歴を読み込めませんでした": "Could not load the version history",
  "版履歴の読込に失敗しました": "Failed to load the version history",
  "復元できませんでした": "Could not restore",
  "復元に失敗しました": "Failed to restore",
  "履歴を読み込めませんでした": "Could not load the history entry",
  "履歴読込に失敗しました": "Failed to load the history entry",
  "トリガーを読み込めませんでした": "Could not load the triggers",
  "トリガー読込に失敗しました": "Failed to load the triggers",
  "トリガーを発行できませんでした": "Could not issue the trigger",
  "トリガー発行に失敗しました": "Failed to issue the trigger",
  "トリガーを失効できませんでした": "Could not revoke the trigger",
  "トリガー失効に失敗しました": "Failed to revoke the trigger",
  "スケジュールを読み込めませんでした": "Could not load the schedules",
  "スケジュール読込に失敗しました": "Failed to load the schedules",
  "スケジュールを登録できませんでした": "Could not register the schedule",
  "スケジュール登録に失敗しました": "Failed to register the schedule",
  "スケジュールを変更できませんでした": "Could not change the schedule",
  "スケジュール変更に失敗しました": "Failed to change the schedule",
  "スケジュールを削除できませんでした": "Could not delete the schedule",
  "スケジュール削除に失敗しました": "Failed to delete the schedule",
  "バックアップファイルが JSON ではありません":
    "The backup file is not JSON",
  "APIキーを取得できませんでした": "Could not load the API keys",
  "APIキー取得に失敗しました": "Failed to load the API keys",
  "APIキーを発行できませんでした": "Could not issue the API key",
  "APIキー発行に失敗しました": "Failed to issue the API key",
  "APIキーを失効できませんでした": "Could not revoke the API key",
  "APIキー失効に失敗しました": "Failed to revoke the API key",
  "セッションを取得できませんでした": "Could not load the sessions",
  "セッション取得に失敗しました": "Failed to load the sessions",
  "セッションを失効できませんでした": "Could not revoke the session",
  "セッション失効に失敗しました": "Failed to revoke the session",
  "他のセッションを失効できませんでした":
    "Could not revoke the other sessions",
  "パスワードを変更できませんでした": "Could not change the password",
  "パスワード変更に失敗しました": "Failed to change the password",
  "状態を取得できませんでした": "Could not load the status",
  "状態取得に失敗しました": "Failed to load the status",
  "操作に失敗しました": "The operation failed",
  "設定開始に失敗しました": "Failed to start setup",
  "有効化に失敗しました": "Failed to enable",
  "無効化に失敗しました": "Failed to disable",
  "再発行に失敗しました": "Failed to regenerate",
  "監査ログを取得できませんでした": "Could not load the audit log",
  "監査ログの取得に失敗しました": "Failed to load the audit log",
  "利用状況を取得できませんでした": "Could not load the usage summary",
  "利用状況の取得に失敗しました": "Failed to load the usage summary",
  "ジョブ履歴を取得できませんでした": "Could not load the job history",
  "ジョブ状態を取得できませんでした": "Could not load the job status",
  "ジョブ状態取得に失敗しました": "Failed to load the job status",
  "ジョブを開始できませんでした": "Could not start the job",
  "非同期実行に失敗しました": "Background run failed",
  "レシピ実行に失敗しました": "Recipe run failed",
  "不明なエラーです": "Unknown error",
};

// 📌 文言の差し替え。日本語表示では原文をそのまま返すため、
// 既定の見え方は従来と変わらない。{name} は params で置き換える。
export function translate(
  locale: Locale,
  text: string,
  params?: Record<string, string | number>,
): string {
  const template = locale === "en" ? (english[text] ?? text) : text;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
