# ARCHITECTURE

## 構成

mojuleagent は単一の Node.js プロセスで API と画面の両方を配信する。

```
client/            React 画面（レシピビルダー）
server/
  index.ts         Express アプリ、全ルート、認証・RBAC・レート制限
  modules.ts       モジュールレジストリとレシピ実行エンジン
  marketplace.ts   マーケットプレイスの同梱・外部カタログ統合と検索
  llm.ts           OpenAI 互換 LLM への接続（オプトイン）とデモ応答
  fetch.ts         外部データ取得（許可ドメイン制、SSRF 対策つき）
  mail.ts          招待メールの SMTP 配信（オプトイン、既定は無効）
  recipes.ts       レシピの保存（JSON ファイル）
  triggers.ts      Webhook トリガー（トークンハッシュの保存・検証）
  runs.ts          実行履歴の保存（JSON ファイル、最新 100 件）
  jobs.ts          非同期ジョブの管理（メモリ内、同時 2 件）
  auth.ts          ユーザー・セッション・招待・API キー
  store.ts         JSON ファイル保存の共通処理（原子書き込み+直列化）
  openapi.ts       OpenAPI 3.1 契約ドキュメント
shared/
  module.ts        モジュールの型（マニフェスト/入出力）
  marketplace.ts   マーケットプレイス項目の型
  validation.ts    zod による入力検証スキーマ
data/              実行時データ（Git / Docker イメージには含めない）
```

## リクエストの流れ

1. すべてのリクエストに `x-request-id` を付け、Helmet で基本ヘッダーを付与する。
2. Cookie セッションまたは Bearer API キーからユーザーを解決する（失敗してもこの時点では拒否しない）。
3. ルートごとのガードが認可を判断する。
   - ワークスペース系は常にログイン必須。
   - レシピ・履歴・ジョブと `/api/run`・`/api/ask` は `AUTH_REQUIRED=true` のときログイン必須。
   - 書き込み系はロール（owner / editor / viewer）でも制限する。
4. 入力は zod スキーマで検証し、失敗は `{ error: { code, message }, requestId }` で返す。
5. レシピ実行はモジュールを順に適用し、各ステップの入出力と所要時間を記録して履歴へ保存する。失敗した実行も `status: "failed"` とエラー文で残す（キャンセルと認証拒否は残さない）。
6. 招待発行時はメール配信アダプター（`server/mail.ts`）が招待トークンをメールで届ける。既定は無効で、`MOJULE_MAIL_ENABLED=true` と SMTP 設定でのみ送信する（新規依存なし、Node 標準の net / tls による最小 SMTP クライアント。STARTTLS・AUTH LOGIN 対応）。送信失敗時も招待は成立し、応答の `mail.status` で状態を返す。本番ではトークンをレスポンスに含めない。
7. マーケットプレイスは同梱カタログを正とし、`MOJULE_MARKETPLACE_CATALOG_URL` と許可ドメインを明示した場合だけ外部カタログを取得して統合する。取得は `server/fetch.ts` の許可ドメイン制・SSRF 対策・サイズ上限・タイムアウトを共用し、結果はキャッシュする（既定 5 分、同時取得は 1 本に集約）。カタログ形式は `schemaVersion: 1` の JSON で、項目ごとに厳格検証し、不正項目・未知フィールド・同梱 ID との衝突・重複は取り込まない。外部コードの取得・実行はせず、`moduleId` が登録済みモジュールへ対応付いた項目だけ `available: true` としてレシピへ追加でき、未対応項目はメタデータ表示のみ。取得・形式の失敗時は同梱カタログのみ返し、状態を応答の `catalog` に含める。
8. Webhook トリガーはレシピごとに発行する資格情報で、管理（発行・一覧・失効）は owner のみ、実行（`POST /api/webhooks/:id/run`）はログインの代わりにトリガートークンで認可する。トークンは SHA-256 ハッシュだけを保存し発行時のみ表示する。ボディは `{ message }` か任意の JSON ペイロードで、message が無ければ全体を文字列化して入力に渡す（上限 12000 文字）。履歴には `source: "webhook"` とトリガー ID を残す。レシピ削除時はトリガーも一緒に消す。
9. 実行履歴はキーワード・レシピ・成否・モード・期間で検索でき（`GET /api/runs`、条件は zod で検証し未知パラメータは 400）、同じ条件でレシピ単位の集計（`GET /api/runs/stats`）と JSON / CSV エクスポート（`GET /api/runs/export`）が得られる。認可は `/api/runs` 配下の認証ガードに一括で任せる。

## レシピ実行エンジン

- 各モジュールはマニフェスト（id / 名前 / カテゴリ / 入力ポート / 出力ポート）と実行関数を持つ。
- 検証では「必須ポートが前段までの出力で満たされるか」を辿る。知識・変換カテゴリは `text` を引き継ぎ、`output.markdown` は answer / summary / keywords / text のいずれかを受け付ける。
- `control.branch`（制御カテゴリ）は直列実行のまま条件分岐を担う。config の演算子（contains / not-contains / equals / starts-with / ends-with / matches）と値で入力テキストを評価し、`whenTrue` / `whenFalse` テンプレート（`{text}` 置換、空なら素通し）で後段へ流す `text` を切り替え、`branch`（"true"/"false"）と `matched` も出力する。グラフ実行へは作り替えず、設定の検証（演算子・型・正規表現の長さ上限）はレシピ検証時に行う。
- `knowledge.fetch`（知識カテゴリ）は `MOJULE_FETCH_ALLOWED_HOSTS` で許可したドメインの URL からテキストを取得し、入力の前に付加する。未設定なら無効（エラー）。http/https のみで認証情報入り URL は拒否し、プライベート・ループバック・予約アドレス宛てと許可外ドメインへのリダイレクトは拒否する。DNS 解決結果を検証して接続先を固定し、サイズ上限・タイムアウト・テキスト形式のみ受付で後段を守る。取得元はクエリを除いてステップ出力に残す。
- `ai.respond` は LLM 有効時は OpenAI 互換 API を呼び、無効時はデモ応答を返す。実行結果の `mode` にどちらだったかを記録する。主モデルが失敗（接続エラー・タイムアウト・エラー応答・空応答）したら、`MOJULE_LLM_FALLBACK_MODELS`（同じ接続先の予備モデル列）と `MOJULE_LLM_FALLBACK_BASE_URL` 等（予備接続先）の順に切り替える。呼び出し側のキャンセルでは切り替えない。応答したモデル名と `fallback` の有無をステップ出力へ残し、履歴から追える。API キーは認証ヘッダー以外へ出さない。

## 非同期ジョブ

- ジョブはメモリ内で管理し、キューは同時実行 2 件まで処理する。保持は最大 100 件で、終了済みから古い順に間引く。
- 進捗はステージ（queued → running → recording → completed）を持ち、SSE（`GET /api/jobs/:id/events`）で購読できる。
- キャンセルは AbortSignal で実行へ伝播し、中断された実行は履歴に残さない。再実行は終了済みジョブだけを対象とする。

## 保存

- レシピ・履歴・認証データはそれぞれ 1 つの JSON ファイルに保存する。書き込みは「一時ファイル+rename」の原子的書き換えで、同一ファイルへの書き込みは直列化する（`server/store.ts`）。
- 認証データは平文で秘密を持たない。パスワードは scrypt ハッシュ、セッション・招待・API キー・Webhook トリガートークンは SHA-256 ダイジェストで保存する。

## 配信形態

- 開発時: Vite をミドルウェアとして同一プロセスで動かす。
- 本番時: `dist/public` の静的ファイルを Express が配信し、SPA フォールバックする。未知の `/api/*` はフォールバックせず JSON の 404 を返す。
- Docker: マルチステップではなく単一ステージで、依存インストール→ビルド→非 root 実行。ヘルスチェックは `/api/health`。
