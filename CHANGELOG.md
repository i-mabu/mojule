# CHANGELOG

## v1.6.0（2026-12-23）

- レシピの Webhook トリガーを追加した（#18）。保存済みレシピごとにトリガートークン（`wh_` 接頭辞、SHA-256 ハッシュ保存、発行時のみ表示）を発行・一覧・失効でき（管理は owner のみ）、外部サービスは `POST /api/webhooks/:id/run` に Bearer か `x-mojule-trigger-token` ヘッダーでトークンを付けてレシピを起動できる。ボディは `{ message }` か任意の JSON ペイロードを受け付け、message が無い場合はペイロード全体を文字列化して入力に渡す（上限は通常実行と同じ 12000 文字、全体 1MB）。トークンなし・誤り・失効済み・未知 ID は同じ 401 で拒否し、存在の有無を漏らさない。実行履歴には `source: "webhook"` とトリガー ID が残り、CSV エクスポートにも source 列を追加した。レシピ削除時はそのトリガーも一緒に削除する。画面にトリガー管理（発行・一覧・失効、トークンは発行直後のみ表示）を追加した。

## v1.5.1（2026-12-23）

- CI アクションを Node 24 対応版へ更新し、Node 20 非推奨警告を解消した（#16）。actions/checkout v7、actions/setup-node v7、pnpm/action-setup v6、browser-actions/setup-chrome v2。
- Dependabot PR を棚卸しして取り込んだ（#16）。minor/patch（@types/react、esbuild、tsx）とメジャーの express 5.3.0（ワイルドカード記法を `/*splat` へ追随）、typescript 7.1.2、@types/node 26.6.12。helmet 9.0.0 は Node 22+ 必須で Node 20 マトリクスと衝突するため保留し、Node 20 対応を切る判断と合わせて別途扱う。

## v1.5.0（2026-12-23）

- マーケットプレイスの外部カタログ取得を追加した（#10）。既定は同梱カタログのみで、`MOJULE_MARKETPLACE_CATALOG_URL` と許可ドメイン（`MOJULE_FETCH_ALLOWED_HOSTS`）を明示した場合だけ、`knowledge.fetch` と同じ SSRF 対策・サイズ上限・タイムアウトを通して `schemaVersion: 1` の JSON カタログを取得する。項目ごとに厳格検証し、不正項目・未知フィールド・同梱 ID との衝突・重複は取り込まない。外部モジュールのコード取得・実行はせず、`moduleId` が登録済みモジュールへ対応付いた項目だけレシピへ追加でき、未対応項目はメタデータ表示のみになる。取得・形式の失敗時は同梱カタログのみで動作し、応答の `catalog`（`disabled` / `ok` / `failed`、外部件数、拒否件数）と画面表示で状態が分かる。キャッシュ（既定 5 分）と同時取得の集約つき。`GET /api/health` に `marketplaceExternal` を追加した。
- CI の E2E 失敗を修正した。E2E が旧モジュール数（7 件）の表示を待ち続けていたため、API の実登録数に追随させた。あわせて待機タイムアウト時の画面抜粋、サーバー起動失敗時のログ、CI 向け Chrome フラグ（`--disable-dev-shm-usage` 等）、Node 20 向け `--experimental-websocket`（CDP 接続用）、外部接続系環境変数の明示無効化を追加した。

## v1.4.0（2026-12-23）

- 外部データ取得モジュール `knowledge.fetch`（知識カテゴリ）を追加した（#6）。許可ドメイン（`MOJULE_FETCH_ALLOWED_HOSTS`、カンマ区切り、`*.example.com` はサブドメインのみ）を明示した場合だけ URL からテキストを取得して入力へ付加し、未設定なら無効。SSRF 対策として http/https のみ、認証情報入り URL の拒否、プライベート・ループバック・予約アドレス宛ての拒否、リダイレクト先の再検証、DNS 解決結果への接続先固定（リバインディング防止）、応答サイズ上限（既定 256KB）とタイムアウト（既定 10 秒）、テキスト形式のみ受付を実装した。取得元はクエリを除いてステップ出力と履歴に残す。マーケットプレイス掲載、レシピビルダーの URL 設定欄、URL の静的検証、`GET /api/health` への `fetch` 状態追加つき。モジュールは 9 件になった。
- CI を整備した。GitHub Actions が push / pull request で Node 20 / 22 のマトリクスで `pnpm verify`（型チェック・テスト・ビルド・E2E）を実行し、PR では古い実行を打ち切る。Dependabot（GitHub Actions と npm 依存、週次）も追加した。

## v1.3.0（2026-12-23）

- LLM プロバイダのフォールバックを追加した（#5）。主モデルが失敗（接続エラー・タイムアウト・エラー応答・空応答）したら、`MOJULE_LLM_FALLBACK_MODELS`（同じ接続先の予備モデル、カンマ区切り）と `MOJULE_LLM_FALLBACK_BASE_URL` / `MOJULE_LLM_FALLBACK_API_KEY` / `MOJULE_LLM_FALLBACK_MODEL`（予備接続先）の順に自動で切り替える。既定は従来どおり外部接続なしのデモモードで、設定したときだけ接続する。応答したモデル名と `fallback` の有無が `ai.respond` のステップ出力と実行履歴に残り、`GET /api/health` に `llmModel` と `llmFallbackCount` を追加した。API キーはログ・レスポンス・履歴へ出さない。

## v1.2.0（2026-12-23）

- 招待メール配信アダプターを追加した（#4）。新規依存なしで Node 標準の net / tls による最小 SMTP クライアントを実装し、既定は無効（外部接続なし）。`MOJULE_MAIL_ENABLED=true` と `MOJULE_MAIL_FROM` / `MOJULE_MAIL_SMTP_HOST` 等の設定でのみ送信し、STARTTLS と AUTH LOGIN に対応する。送信失敗時も招待は成立し、応答の `mail.status`（`disabled` / `sent` / `failed`）で状態が分かる。本番では従来どおり招待トークンを API レスポンスに含めず、メール本文にだけ入れる。`GET /api/health` に `mail` の状態を追加した。

## v1.1.0（2026-12-23）

- 実行履歴の検索とエクスポートを追加した（#3）。`GET /api/runs` がキーワード・レシピ・成否・モード・期間・ページングを受け付け、`GET /api/runs/stats` がレシピ単位の集計（回数・成功率・平均所要時間）を、`GET /api/runs/export?format=json|csv` が絞り込み結果のダウンロードを返す。失敗した実行も `status: "failed"` で履歴に残るようになった（キャンセルと認証拒否は従来どおり残らない。`status` の無い旧レコードは成功として扱う）。CSV は数式インジェクション対策つき。履歴画面に検索UI・集計表示・エクスポート操作を追加した。

- 条件分岐モジュール `control.branch`（制御カテゴリ）を追加した（#2）。条件（contains / not-contains / equals / starts-with / ends-with / matches）を評価し、真/偽テンプレートで後段へ流すテキストを切り替える。マーケットプレイス掲載、レシピビルダーの設定欄、設定検証つき。モジュールは 8 件になった。

## v1.0.0（2026-11-29）

プロジェクトを新規に再構築し、バージョンを 1.0.0 にリセットした回。再構築にあたって従来実装の公開挙動（API、保存形式、環境変数、UI）は互換を維持している。判断の詳細は DESIGN.md を参照。

### 再構築の内容

- Express + React/Vite の全ファイルを新規作成し、従来と同等の機能を実装した。
  - モジュールレジストリ（7 モジュール）とポート接続検証、標準レシピ
  - レシピの保存・検証・実行（同期/非同期ジョブ/SSE 進捗/キャンセル/リトライ）
  - 認証（登録・ログイン・招待・ロール・API キー）とワークスペース
  - OpenAPI 3.1 契約（`/api/openapi.json`）とドキュメントページ（`/api/docs`）
  - デモモードと OpenAI 互換 LLM 接続（オプトイン）
- JSON 保存処理を `server/store.ts` に共通化した（保存形式は不変）。
- パッケージマネージャを pnpm に統一し、package-lock.json の同梱を取りやめた。
- CI に workflow_dispatch トリガーを追加した。

### 引き継いだセキュリティ修正

従来実装で修正済みだった次の挙動を、再構築でも維持し、テストで固定した。

- `AUTH_REQUIRED=true` のとき `/api/run` と `/api/ask` を含む実行系 API が未認証リクエストを 401 で拒否すること（拒否された実行は履歴に残らない）。
- `.dockerignore` / `.gitignore` が `data/` と `.env` を除外し、`auth.json` が Git と Docker イメージへ混入しないこと。
- 認証系レート制限（20 回/分）、ログインのタイミング側チャネル対策、オーナーのロール変更拒否、本番環境で招待トークンをレスポンスに含めないこと。

### テスト

- スモークテスト 18 件、契約テスト（OpenAPI 構造・全 33 オペレーションのプローブ・AUTH_REQUIRED/RBAC）、セキュリティ回帰テスト 3 件、ブラウザ E2E 4 件を用意した。
- `pnpm verify` で型チェックから E2E までを一括実行できる。
