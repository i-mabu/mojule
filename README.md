# mojuleagent

モジュールで組み立てる AI エージェント。知識・変換・推論を小さなモジュールとして扱い、レシピ（モジュールの実行順）で組み替える独立型の Web サービスです。

| 項目 | 内容 |
| --- | --- |
| バージョン | 1.33.0 |
| 状態 | 再構築版（従来実装と同等の機能・互換性を維持） |
| 稼働先 | ローカル / Docker（各自の環境で起動） |
| 実装 | TypeScript / Express 4 / React 19 + Vite 7 / zod |

## 概要

- **モジュールレジストリ**: 入力・知識・推論・変換・制御・出力の 9 モジュールを提供し、入力/出力ポートで接続を検証します。
- **マーケットプレイス**: 同梱カタログに加え、`MOJULE_MARKETPLACE_CATALOG_URL` と許可ドメイン（`MOJULE_FETCH_ALLOWED_HOSTS`）を明示した場合だけ外部カタログ（`schemaVersion: 1` の JSON）を取得して統合します。項目ごとに検証し、不正項目や同梱 ID との衝突は取り込みません。外部モジュールのコード取得・実行はせず、既存モジュールへ対応付けられた項目だけレシピへ追加でき、未対応項目はメタデータ表示のみです。取得失敗時は同梱カタログのみで動作します。
- **外部データ取得**: `knowledge.fetch` が許可ドメイン（`MOJULE_FETCH_ALLOWED_HOSTS`）の URL からテキストを取得して入力へ付加します。未設定なら無効で、プライベート宛て・認証情報入り URL・許可外へのリダイレクトは拒否します（SSRF 対策）。
- **条件分岐**: `control.branch` が条件（contains / equals / matches 等）を評価し、真/偽で後段へ流すテキストを切り替えます。
- **レシピビルダー**: ブラウザ上でモジュールを追加・並べ替えしてレシピを作成し、保存・再実行できます。保存時にタグ（最大 10 件・1 件 40 文字まで、カンマ区切り）を付けられ、保存済みレシピ一覧はキーワードとタグで絞り込め、各レシピを複製できます。
- **レシピのお気に入り（ピン留め）**: 保存済みレシピをワークスペース共有でピン留めでき（変更は保存と同じく owner / editor のみ）、一覧ではお気に入りが先に並びます。「お気に入りだけ」の絞り込みもできます。ピン留めは内容の変更ではないため版・更新日時は進まず、保存・バージョン復元でも保たれます（複製先は未ピンから始まります）。バックアップ／復元にも含まれます。
- **レシピ単体の書き出し／取り込み**: 保存済みレシピ 1 件を JSON ファイル（`kind: "mojule.recipe"`、レシピ本体はバックアップ内の項目と同一形式）で書き出し、取り込めます。版履歴・タグ・お気に入りは含まれますが、Webhook トリガーと定期実行スケジュールは含めず、取り込み先で改めて発行・登録が必要です。書き出しはレシピ閲覧と同じ扱い（viewer も可）、取り込みは保存と同じく owner / editor のみです。ID が既存と衝突した場合は上書きせず、新しい ID（「元の ID-import」、衝突時は連番）で取り込み、応答と画面で改名が分かります。
- **レシピの複製**: 保存済みレシピを新しい ID・第 1 版として複製できます（保存と同じく owner / editor のみ）。名前は「元の名前 のコピー」として一意化され（指定も可）、タグ・説明・ノードは引き継ぎます。版履歴・Webhook トリガー・定期実行スケジュールは引き継がないため、複製先で改めて発行・登録が必要です。
- **レシピのバージョン履歴**: 保存のたびに版が進み、直近 20 版まで内容を保持します。過去の版へ復元すると、その内容が新しい版として記録され履歴は消えません（閲覧は viewer も可、復元は owner / editor のみ）。保存済みレシピの実行は、実行時点の版が実行履歴と CSV エクスポートに残ります。
- **実行方法**: 同期実行（`POST /api/run`）、質問形式（`POST /api/ask`）、SSE 進捗付きの非同期ジョブ（`POST /api/jobs`）の 3 系統。保存済みレシピの実行・Webhook トリガー・定期実行も同じ実行経路を通ります。
- **レシピ実行のタイムアウト**: 実行全体の上限をレシピごとに `timeoutMs`（100–3600000 ミリ秒、画面では秒で入力）で指定でき、サーバー既定 `MOJULE_RUN_TIMEOUT_MS` より優先されます。どちらも `0` は無制限で、レシピ側の `0` はサーバー既定を打ち消します。未指定・未設定では従来どおり全体の上限はありません（LLM・外部取得それぞれの個別タイムアウトだけが効きます）。期限を過ぎると LLM・外部取得などの待ちを中断し、遅れて終わった結果は捨てます。タイムアウトは失敗として実行履歴に残り（`errorCode: "TIMEOUT"`、CSV にも列あり）、失敗通知にも `errorCode` が付きます。ジョブでは `failed`（エラーコード `TIMEOUT`）になり、同期実行では `504 RUN_TIMEOUT` を返します。手動キャンセルは従来どおり `cancelled` で実行履歴には残りません。タイムアウト指定は版履歴・複製・バックアップ／復元・単体書き出し／取り込みにも含まれます。
- **同時実行数の上限**: 同期実行・非同期ジョブ・Webhook トリガー・定期実行の全経路を共通で数え、既定で同時に 4 件まで実行します（`MOJULE_RUN_CONCURRENCY`、0–100、0 で無制限）。超過分は FIFO で待機し（`MOJULE_RUN_QUEUE_MAX`、既定 20 件、0–1000、0 では待たずに即拒否）、待機枠も埋まっていたら拒否します。同期実行では `429 RUN_CONCURRENCY_LIMITED`（上限と待機枠つき）、ジョブでは `failed`（エラーコード `CONCURRENCY_LIMIT`）になり、いずれも失敗として実行履歴（`errorCode: "CONCURRENCY_LIMIT"`）と失敗通知に残ります。待機中は実行タイムアウトを数え始めず、待機中のジョブのキャンセルは従来どおり `cancelled` で実行履歴には残りません。`GET /api/health` の `runConcurrency`（`limit` / `queueMax` / `active` / `queued`）で現在の実行・待機数を確認できます。不正な環境変数は起動時にエラーになります。
- **ジョブの保持・整理とキャンセル履歴**: 終了済みジョブ（完了・失敗・キャンセル）は `JOB_HISTORY_FILE`（既定 `./data/jobs.json`）へ保存され、再起動後も一覧（`GET /api/jobs?status=cancelled` 等の状態絞り込みつき）・個別取得・再実行で確認できます（画面の JOB HISTORY パネルでも確認できます）。保持は既定で終了済み最新 100 件まで・期間は無制限で、`MOJULE_JOB_RETENTION_MAX`（0–1000）と `MOJULE_JOB_RETENTION_DAYS`（0–3650 日）で変えられ、どちらも `0` でその上限を無効化できます（不正な値は起動時にエラー）。整理は投入時・終了時・起動時に行い、実行中・待機中のジョブは消しません。消えた件数は一覧応答の `retention`（`maxJobs` / `retentionDays` / `totalPruned` / `lastPrune`）と画面、サーバーログ、履歴ファイル隣のメタファイル（`jobs.json.meta.json`、中身は含みません）に残ります。ジョブ履歴はワークスペースのバックアップには含まれません。
- **LLM 接続**: 既定は外部接続なしのデモモード。環境変数で OpenAI 互換 API に接続でき、主モデルが失敗したら予備モデル／予備接続先へ自動で切り替わります。応答したモデルは実行履歴に残ります。
- **認証とワークスペース**: メール+パスワード認証、招待、ロール（owner / editor / viewer）、API キーを備えます。`AUTH_REQUIRED=true` で API 全体に認証を必須化できます。
- **セッション管理**: ログイン中の自分のセッションを一覧（発行・最終利用・有効期限・User-Agent、現在のセッションの印つき）・個別失効・他セッション一括失効できます（画面の SESSIONS パネル、`GET /api/auth/sessions` 等）。有効期限は既定 7 日で `MOJULE_SESSION_TTL_DAYS`（1–365）で変えられ、不正な値は起動時にエラーになります。パスワード変更（`POST /api/auth/password`、現在のパスワード確認つき）では現在のセッション以外がすべて失効します。セッション管理とパスワード変更は Cookie セッションの本人だけが行え、API キーではできません。トークンやダイジェストは応答に含めません。
- **二要素認証（TOTP）**: 認証アプリの 6 桁コード（RFC 6238、30 秒周期）による二要素認証を任意で有効化できます（画面の TWO-FACTOR AUTH パネル、`GET /api/auth/totp` 等）。既定は無効で、有効化していない利用者のログインは従来どおりです。設定開始（現在のパスワード確認つき）で秘密鍵と登録 URI を一度だけ表示し、認証アプリのコードで確認できた場合だけ有効化します（設定途中の秘密鍵は 10 分で期限切れ、有効化まではログインに影響しません）。有効化時は 1 回限りのリカバリーコード 10 件を一度だけ表示し、他のセッションは失効します。有効化後のログインは `totpCode`（6 桁コードかリカバリーコード）が必須で、未入力は `401 TOTP_REQUIRED`（失敗として数えません）、誤りはログイン失敗として数えます。使ったコードの再送は拒否します。無効化とリカバリーコード再発行は現在のパスワードとコードの両方を確認し、再発行で古いコードは無効になります。秘密鍵は `auth.json` 内にだけ保存し、応答（発行時を除く）・ログ・監査ログ・バックアップには含めません。リカバリーコードはハッシュ保存です。設定・無効化は Cookie セッションの本人だけが行え、API キーではできません。有効化・無効化・再発行・リカバリーコード使用は監査ログに記録されます。
- **ログイン試行の保護**: 既存の IP 単位レート制限（認証系 20 回/分）に加え、メールアドレスと送信元 IP の組ごとにログイン失敗を数えます。既定では 15 分以内に 5 回失敗すると 15 分ロックされ（`429 LOGIN_LOCKED`、`retryAfterSeconds` と `Retry-After` つき）、ロック中の試行で期限は延びず、期限が来れば自動で解除されます。成功ログインで失敗記録は消え、パスワード変更でもその利用者のロックは解除されます。組で数えるため、攻撃者が別 IP から他人のアカウントを締め出すことはできません。未登録メールでも同じ応答になり、登録有無は分かりません。`MOJULE_LOGIN_MAX_FAILURES`（0–100、0 で無効）・`MOJULE_LOGIN_LOCKOUT_MINUTES`（1–1440）・`MOJULE_LOGIN_FAILURE_WINDOW_MINUTES`（1–1440）で変えられ、不正な値は起動時にエラーになります。ロック開始は監査ログ（`auth.login_locked`）にも記録されます。
- **API キーのスコープ**: キーごとに権限範囲を指定して発行できます（画面の API KEYS パネル、または `POST /api/workspace/api-keys` の `scopes`）。`read`（レシピ・履歴・ジョブ・カタログの閲覧）、`run`（実行、read を含む）、`write`（レシピ・スケジュールの作成・変更・削除、read を含む）、`admin`（メンバー・招待・API キー・監査ログ・バックアップ／復元・Webhook トリガーの管理、全権）の 4 種で、判定はサーバー側で一元化し、範囲外は 403（`API_KEY_SCOPE_FORBIDDEN`）になります。スコープ未指定で発行したキーと導入前の既存キーは、従来どおり全権のままです。
- **API キー単位のレート制限**: 発行時に 1 分あたりの上限（`rateLimitPerMinute`、1–10000）を指定したキーだけに、固定 1 分窓のキー単位制限が付きます（画面の API KEYS パネルでも指定可）。未指定で発行したキーと導入前の既存キーは従来どおり制限なしです。対象はそのキーで認証した API リクエストで、公開情報（health・OpenAPI）・認証経路・Webhook トリガー実行は数えず、スコープ外で 403 になったリクエストも枠を消費しません。既存の IP 単位制限（実行系 60 回/分・認証系 20 回/分）とは独立で両方を通る必要があり、送信元を分散させてもキー単位の上限は効きます。応答には `x-apikey-ratelimit-limit` / `x-apikey-ratelimit-remaining` / `x-apikey-ratelimit-reset` ヘッダーが付き、超過時は 429（`API_KEY_RATE_LIMITED`、`retryAfterSeconds` と `Retry-After` つき）になります。カウントはメモリ内だけに持ち、再起動でリセットされます。一覧と `GET /api/auth/me`（キー認証時）で上限を確認でき（制限なしは `null`）、発行は監査ログにも上限つきで残ります。
- **招待メール配信**: 既定は無効（外部接続なし）。`MOJULE_MAIL_ENABLED=true` と SMTP 設定で、招待トークンをメールで届けます。送信失敗時も招待は成立し、応答の `mail.status`（`disabled` / `sent` / `failed`）で状態が分かります。本番ではトークンを API レスポンスに含めません。
- **Webhook トリガー**: 保存済みレシピごとにトリガートークン（`wh_` 接頭辞）を発行し、外部サービスから `POST /api/webhooks/:id/run` でレシピを起動できます。トークンはハッシュ保存で発行時のみ表示され、失効もできます。ボディは `{ message }` か任意の JSON ペイロード（message が無ければ全体を文字列化して入力へ、上限 12000 文字）。実行履歴にはトリガー経由であることが残ります。
- **定期実行スケジュール**: 保存済みレシピごとに間隔（1 分〜1 週間）と入力メッセージを登録すると、サーバーが期限に実行します（管理は owner のみ、1 レシピ 20 件まで）。既定では何も登録されておらず、勝手には実行されません。同じスケジュールの同時実行はせず、サーバー停止中の取りこぼしは再開後に 1 回だけ実行します。実行履歴には定期実行経由であることが残ります。
- **実行結果の Webhook 通知**: 既定は無効（外部接続なし）。`MOJULE_NOTIFY_WEBHOOK_URL` を明示すると、実行の失敗（`MOJULE_NOTIFY_EVENTS=all` で成功も）を JSON で POST します。本文は実行 ID・レシピ・成否・起動経路・エラー文（先頭 500 文字）だけで、入力・出力・秘密情報は含めません。`MOJULE_NOTIFY_WEBHOOK_SECRET` 設定時は HMAC-SHA256 署名（`x-mojule-signature`）を付けます。送信はベストエフォートで、失敗しても実行結果は壊れません。
- **テーマの切替**: 画面右上の「テーマ」でライト／ダークを切り替えられます。既定は従来どおりライトで、保存済みの選択がダークの場合だけダークで開きます。選択はそのブラウザにだけ保存され（再読み込み後も保たれます）、切替は画面側だけで完結するため API 契約・サーバー応答・保存データは変わりません。入力欄やスクロールバー等のブラウザ標準部品もテーマに合わせます。
- **表示密度の切替**: 画面右上の「表示密度」でゆったり／標準／コンパクトを切り替えられます。既定は従来どおり標準（従来の余白そのまま）で、保存済みの選択がゆったり／コンパクトの場合だけその密度で開きます。選択はそのブラウザにだけ保存され（再読み込み後も保たれます）、切替は画面側だけで完結するため API 契約・サーバー応答・保存データは変わりません。余白（パネル・カード・入力欄・ボタン等）だけが変わり、文字の大きさは変わりません。`Alt + D` でも巡回できます。
- **印刷向け表示**: ブラウザの印刷では、画面表示を変えずに印刷時だけ白地・黒文字・1 カラムに整えます。テーマ（ダーク）や表示密度によらず同じ印刷用配色・余白になり、切替・ボタン・検索欄などの操作部品は紙に出ません（入力欄の中身と本文・履歴は残ります）。見出しやカードがページ境界で分断されないよう改ページも制御し、余白は `@page` で 14mm にします。印刷用スタイルは画面側（`client/src/style.css` の `@media print`）だけで完結し、API 契約・サーバー応答・保存データは変わりません。
- **キーボードショートカット**: 画面右上の「ショートカット」または入力中でないときの `?` / `Ctrl / Cmd + /` で一覧を開けます。`Ctrl / Cmd + Enter` でレシピ実行、`Ctrl / Cmd + Shift + Enter` でバックグラウンド実行、`Ctrl / Cmd + S` で保存でき、これらは入力中でも使えます。レシピ編集欄では `Ctrl / Cmd + Z` で取り消し、`Ctrl / Cmd + Shift + Z` / `Ctrl / Cmd + Y` でやり直しもできます。入力中でないときは `/` または `Alt + H` で実行履歴検索、`Alt + M` でメッセージ、`Alt + R` で保存済みレシピ検索へ移動し、`Alt + T` でテーマ、`Alt + D` で表示密度、`Alt + L` で表示言語を切り替えられます。文字入力中は単独キーや Alt 操作を横取りせず、日本語変換中や長押しでも発火しません。一覧は `Esc`・背景クリック・「閉じる」で閉じ、元のフォーカスへ戻ります。画面側だけで完結し、API 契約は変わりません。
- **レシピ編集の取り消し・やり直し**: レシピビルダーの「取り消し」「やり直し」ボタン、または `Ctrl / Cmd + Z` / `Ctrl / Cmd + Shift + Z`（`Ctrl / Cmd + Y` も可）で、モジュールの追加・削除・並び替え、初期化、保存済みレシピの読み込み、名前・タグ・タイムアウト・モジュール設定の入力を戻したり進めたりできます。履歴は画面のメモリ内だけに最大 100 件持ち、同じ入力欄への連続入力は短時間のものを 1 件にまとめます。実行用メッセージは対象外で、レシピ編集欄以外の入力欄ではブラウザ標準の取り消しを横取りしません。保存済みデータと API 契約は変わりません。
- **下書きの自動保存**: レシピビルダーで未保存の編集があると、入力が止まってから短時間で下書きをそのブラウザ内（localStorage の `mojule.recipe-draft`）だけに自動保存し、サーバーへは送りません。再読み込み時は形を検証できた下書きを復元し、「ブラウザ内の下書きを復元しました」と自動保存時刻を表示します。保存済みレシピ自体は変更されず、API 契約も変わりません。レシピを保存したり保存済みレシピを読み込んだりすると、その状態が基準になって下書きは消えます。「下書きを破棄」で基準の状態へ戻せます（取り消しで下書きへ戻ることもできます）。実行用メッセージは対象外です。壊れた下書きは復元せず破棄し、ブラウザの保存領域が使えない場合は自動保存・復元できないことを画面に表示します。
- **表示言語の切替**: 画面右上の「表示言語」で日本語／English を切り替えられます。既定は従来どおり日本語で、選択はそのブラウザにだけ保存されます（再読み込み後も保たれます）。切替は画面側だけで完結し、API 契約・サーバー応答・保存データは変わりません。サーバーが返す文言（エラーメッセージ・外部カタログの説明・利用者データ）は原文のまま表示されます。日時の表示形式も表示言語に合わせます。
- **実行履歴の検索とエクスポート**: キーワード（入力・出力・エラー・実行者・識別子等）・レシピ・成否・モード・期間に加え、実行者の種別（メンバー／API キー／Webhook／定期実行／未ログイン／不明）・実行者 ID・実行者キーワード（名前・公開接頭辞・ロール）・起動経路（通常／Webhook／定期実行）・エラー種別（`TIMEOUT` / `CONCURRENCY_LIMIT`）・レシピ版・所要時間の範囲で絞り込み、新しい順／古い順に並べ替えられます（画面の RUN HISTORY パネル、`GET /api/runs`）。同じ条件がレシピ単位の集計（`GET /api/runs/stats`）と JSON / CSV エクスポートにも効きます。検索は保持上限で整理された後の履歴が対象で、失敗した実行も履歴に残ります（キャンセルと認証拒否は残りません）。不正な条件・逆転した期間や所要時間範囲は 400 です。
- **実行履歴の保持上限**: 既定は最新 100 件まで・期間は無制限です。`MOJULE_RUN_RETENTION_MAX`（0–1000）と `MOJULE_RUN_RETENTION_DAYS`（0–3650 日）で変えられ、どちらも `0` でその上限を無効化できます（不正な値は起動時にエラー）。整理は記録時・バックアップ復元時・起動時に行い、消えた件数は履歴一覧の応答（`retention.totalPruned` / `lastPrune`）と画面、サーバーログ、履歴ファイル隣のメタファイル（`runs.json.meta.json`、中身は含みません）に残ります。
- **ワークスペースのバックアップ／復元**: owner がレシピ（版履歴含む）・スケジュール・実行履歴・メンバー情報を JSON で書き出せます。パスワード・セッション・招待・API キー・Webhook トリガー・二要素認証の秘密鍵は含めず、復元後も再発行が必要です。復元は項目ごとに検証し不正項目は取り込まず、既存 ID との衝突は `mode=skip`（既定、既存を残す）か `mode=overwrite`（置き換える）で選べます。取り込んだスケジュールは無効化された状態になり、メンバーは参照情報のためアカウントは復元されません。復元リクエストの上限は 5MB です。
- **監査ログ**: メンバー変更・招待、API キーと Webhook トリガーの発行・失効、スケジュール変更、バックアップの書き出し・復元、レシピの削除・復元・複製・ピン留め・書き出し・取り込み、セッション失効・パスワード変更・ログインロック・二要素認証の有効化／無効化／リカバリーコード再発行／使用を記録します（最新 1000 件まで、古い記録から捨てます）。閲覧は owner のみ（`GET /api/workspace/audit-log`）で、キーワード（操作・操作者・対象・補足）・操作種別・操作分類・操作者 ID／キーワード／ロール（ローカル操作含む）・対象・期間で絞り込み、新しい順／古い順に並べ替えられます（画面の AUDIT LOG パネル）。検索は保持済みの最新 1000 件の範囲で、自分のワークスペースとローカル操作の記録だけが見えます。トークンやパスワードは記録しません。保存先は `AUDIT_LOG_FILE`（既定 `./data/audit.json`）です。
- **利用状況の集計**: 実行履歴を基に、メンバー別・API キー別の利用状況（回数・成否・成功率・平均所要時間・モード内訳・最終実行時刻）を集計できます（画面の USAGE パネル、`GET /api/workspace/usage?from=&to=`、期間指定可）。閲覧は監査ログと同じく owner のみで、`AUTH_REQUIRED` の有無によらず判定します（API キーでは `admin` スコープが必要）。実行履歴には実行者の識別情報（メンバー／API キー／Webhook トリガー／定期実行／未ログインの区別と、ID・名前・公開接頭辞・ロール）だけが残り、トークン等の秘密情報は記録しません。API キー経由の実行はメンバーではなくキーへ帰属します。Webhook・定期実行・未ログイン・帰属不明（導入前の旧履歴）の実行は内訳として分けて表示し、集計は保持上限で整理された後の履歴が対象です。
- **契約としての OpenAPI**: `GET /api/openapi.json` が API 契約そのもので、契約テストが実装との一致を保証します。

## クイックスタート

```bash
pnpm install
pnpm dev          # 開発サーバー（http://localhost:3000）
```

本番相当で動かす場合:

```bash
pnpm build
pnpm start
```

Docker の場合:

```bash
docker build -t mojuleagent .
docker run -p 3000:3000 mojuleagent
```

## 環境変数

| 変数 | 既定値 | 説明 |
| --- | --- | --- |
| `PORT` | `3000` | 待ち受けポート（1–65535） |
| `NODE_ENV` | - | `production` で静的配信と Secure Cookie を有効化 |
| `RECIPES_FILE` | `./data/recipes.json` | レシピの保存先 |
| `RUN_HISTORY_FILE` | `./data/runs.json` | 実行履歴の保存先 |
| `JOB_HISTORY_FILE` | `./data/jobs.json` | 終了済みジョブ履歴の保存先 |
| `AUTH_FILE` | `./data/auth.json` | ユーザー・セッション・API キー・二要素認証の保存先（機密として扱う） |
| `WEBHOOK_TRIGGERS_FILE` | `./data/triggers.json` | Webhook トリガー（トークンハッシュ）の保存先 |
| `SCHEDULES_FILE` | `./data/schedules.json` | 定期実行スケジュールの保存先 |
| `AUDIT_LOG_FILE` | `./data/audit.json` | 監査ログの保存先（最新 1000 件） |
| `MOJULE_SCHEDULE_TICK_MS` | `15000` | スケジュールの期限確認間隔（100–60000 ミリ秒） |
| `MOJULE_RUN_RETENTION_MAX` | `100` | 実行履歴の件数上限（0–1000、0 で無制限） |
| `MOJULE_RUN_RETENTION_DAYS` | `0` | 実行履歴の保持日数（0–3650、0 で期間無制限） |
| `MOJULE_JOB_RETENTION_MAX` | `100` | 終了済みジョブの件数上限（0–1000、0 で無制限） |
| `MOJULE_JOB_RETENTION_DAYS` | `0` | 終了済みジョブの保持日数（0–3650、0 で期間無制限） |
| `MOJULE_RUN_CONCURRENCY` | `4` | 同時実行数の上限（0–100、0 で無制限。全実行経路共通、不正な値は起動時にエラー） |
| `MOJULE_RUN_QUEUE_MAX` | `20` | 上限超過分の待機枠（0–1000、0 では待たずに即拒否） |
| `MOJULE_RUN_TIMEOUT_MS` | `0` | 実行全体のタイムアウト既定（0 か 100–3600000 ミリ秒、0 で無制限。レシピ個別の `timeoutMs` が優先され、レシピ側の 0 は既定を打ち消す。不正な値は起動時にエラー） |
| `AUTH_REQUIRED` | `false` | `true` で実行系を含む API に認証を必須化 |
| `MOJULE_SESSION_TTL_DAYS` | `7` | セッションの有効期限（1–365 日、既存セッションには遡らない） |
| `MOJULE_LOGIN_MAX_FAILURES` | `5` | ログインロックまでの失敗回数（0–100、0 で無効。メール＋送信元 IP の組ごと） |
| `MOJULE_LOGIN_LOCKOUT_MINUTES` | `15` | ログインロックの時間（1–1440 分、試行で延びない） |
| `MOJULE_LOGIN_FAILURE_WINDOW_MINUTES` | `15` | ログイン失敗を数える期間（1–1440 分） |
| `MOJULE_LLM_ENABLED` | `false` | `true` かつ API キー設定時に LLM へ接続 |
| `OPENAI_API_KEY` | - | OpenAI 互換 API のキー |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | 接続先（http/https のみ） |
| `OPENAI_MODEL` | `gpt-4o-mini` | 使用モデル |
| `MOJULE_LLM_FALLBACK_MODELS` | - | 同じ接続先の予備モデル（カンマ区切り、順に試行） |
| `MOJULE_LLM_FALLBACK_BASE_URL` | - | 予備の接続先（OpenAI 互換、http/https のみ） |
| `MOJULE_LLM_FALLBACK_API_KEY` | - | 予備接続先のキー（未指定時は `OPENAI_API_KEY`） |
| `MOJULE_LLM_FALLBACK_MODEL` | - | 予備接続先のモデル（未指定時は `OPENAI_MODEL`） |
| `MOJULE_MAIL_ENABLED` | `false` | `true` で招待メールを SMTP 送信（要 `MOJULE_MAIL_FROM` と `MOJULE_MAIL_SMTP_HOST`） |
| `MOJULE_MAIL_FROM` | - | 招待メールの送信元アドレス |
| `MOJULE_MAIL_SMTP_HOST` | - | SMTP サーバーのホスト |
| `MOJULE_MAIL_SMTP_PORT` | `587` | SMTP ポート |
| `MOJULE_MAIL_SMTP_SECURE` | `false` | `true` で接続直後から TLS（465 番など） |
| `MOJULE_MAIL_SMTP_STARTTLS` | `true` | 平文接続でサーバーが提示したら STARTTLS へ切り替える |
| `MOJULE_MAIL_SMTP_USER` | - | SMTP 認証ユーザー（設定時のみ AUTH LOGIN） |
| `MOJULE_MAIL_SMTP_PASSWORD` | - | SMTP 認証パスワード |
| `MOJULE_APP_URL` | - | 招待リンクのベース URL（例: `https://example.com`） |
| `MOJULE_FETCH_ALLOWED_HOSTS` | - | 外部データ取得を許可するドメイン（カンマ区切り、`*.example.com` はサブドメインのみ）。未設定なら取得は無効 |
| `MOJULE_FETCH_MAX_BYTES` | `262144` | 外部データ取得の応答サイズ上限（1024–1048576） |
| `MOJULE_FETCH_TIMEOUT_MS` | `10000` | 外部データ取得のタイムアウト（1000–30000） |
| `MOJULE_FETCH_ALLOW_PRIVATE` | `false` | 開発・テスト専用。`true` でプライベート宛てと非標準ポートを許可（本番では使わない） |
| `MOJULE_MARKETPLACE_CATALOG_URL` | - | 外部マーケットプレイスカタログの URL。未設定なら同梱カタログのみ。取得先ドメインは `MOJULE_FETCH_ALLOWED_HOSTS` への明示も必要 |
| `MOJULE_MARKETPLACE_CACHE_TTL_MS` | `300000` | 外部カタログのキャッシュ保持時間（0–3600000、0 で無効） |
| `MOJULE_NOTIFY_WEBHOOK_URL` | - | 実行結果の通知先 URL。未設定なら通知は無効。認証情報入り URL は不可 |
| `MOJULE_NOTIFY_EVENTS` | `failed` | 通知対象。`failed` は失敗のみ、`all` は成功も通知 |
| `MOJULE_NOTIFY_WEBHOOK_SECRET` | - | 設定時は本文の HMAC-SHA256 署名を `x-mojule-signature` ヘッダーへ付ける |
| `MOJULE_NOTIFY_TIMEOUT_MS` | `10000` | 通知送信のタイムアウト（1000–30000） |
| `MOJULE_NOTIFY_ALLOW_PRIVATE` | `false` | 開発・テスト専用。`true` でプライベート宛てと非標準ポートを許可（本番では使わない） |

`.env.example` に雛形があります。実行時データ（`data/` 配下）は Git と Docker イメージのどちらにも含めません。

## API の入口

- `GET /api/health` — 死活確認（バージョン、LLM モード、メール／外部取得／外部カタログ／実行通知の有効状態、有効なスケジュール数、実行タイムアウトのサーバー既定 `runTimeoutMs`（0 は無制限）、実行履歴の保持ポリシー `runRetentionMax` / `runRetentionDays`、ジョブの保持ポリシー `jobRetentionMax` / `jobRetentionDays`、セッション有効期限 `sessionTtlDays`、ログインロック設定 `loginMaxFailures` / `loginLockoutMinutes` / `loginFailureWindowMinutes` を含む）
- `GET /api/docs` — エンドポイント一覧（HTML）
- `GET /api/openapi.json` — OpenAPI 3.1 契約
- `GET /api/modules` / `GET /api/marketplace` — モジュール一覧と検索（マーケットプレイス応答は `modules` と外部カタログ状態 `catalog` を含む）
- `POST /api/run` / `POST /api/ask` — 同期実行（応答に適用タイムアウト `timeoutMs` を含み、期限超過は `504 RUN_TIMEOUT`）
- `POST /api/jobs` — 非同期実行（`GET /api/jobs/:id/events` で SSE 進捗）。`GET /api/jobs?status=` で状態絞り込みつき一覧（応答に `total` と保持ポリシー・整理の記録 `retention` を含む）、`GET /api/jobs/:id`・`POST /api/jobs/:id/cancel`・`POST /api/jobs/:id/retry`
- `/api/recipes` / `/api/runs` — レシピと実行履歴（`GET /api/recipes?q=&tag=&pinned=` でキーワード・タグ・お気に入り絞り込み、お気に入り優先の並び、応答に `total`・`pinnedCount` とタグ集計を含む。`GET /api/runs?q=&recipeId=&status=&mode=&from=&to=&limit=&offset=` で検索（応答に保持ポリシーと整理の記録 `retention` を含む、`limit` は最大 1000）、`GET /api/runs/stats` でレシピ単位の集計、`GET /api/runs/export?format=json|csv` で絞り込み結果をダウンロード）
- `PUT /api/recipes/:id/pin` — お気に入り（ピン留め）の付け外し（owner / editor のみ、ワークスペース共有、版・更新日時は進まない）
- `GET /api/recipes/:id/export` / `POST /api/recipes/import` — レシピ単体の書き出し（viewer も可、版履歴・タグ・お気に入り含む、トリガー・スケジュールは含めない）と取り込み（owner / editor のみ、ID 衝突時は改名して取り込む）
- `POST /api/recipes/:id/duplicate` — レシピの複製（owner / editor のみ、新しい ID・第 1 版、タグ継承、版履歴・トリガー・スケジュールは引き継がない）
- `/api/recipes/:id/triggers` — Webhook トリガーの発行・一覧・失効（owner のみ）
- `POST /api/webhooks/:id/run` — トリガートークン（Bearer か `x-mojule-trigger-token` ヘッダー）でレシピを起動
- `/api/recipes/:id/schedules` — 定期実行スケジュールの登録・一覧・変更・削除（owner のみ）
- `/api/auth/*` / `/api/workspace/*` — 認証とワークスペース管理（`GET /api/workspace/backup`・`POST /api/workspace/restore?mode=skip|overwrite`・`GET /api/workspace/audit-log`・`GET /api/workspace/usage?from=&to=`（メンバー別・API キー別の利用状況集計）は owner のみ）

エラーは `{ error: { code, message }, requestId }` の形式で統一されています。

## 開発

```bash
pnpm verify   # 型チェック + テスト + ビルド + E2E（CI と同じ。CI は Node 20 / 22 で実行）
```

詳しくは [DEVELOPMENT.md](DEVELOPMENT.md) と [TESTING.md](TESTING.md) を参照してください。

## ドキュメント

- [DESIGN.md](DESIGN.md) — 設計判断と再構築時の対応表
- [ARCHITECTURE.md](ARCHITECTURE.md) — 構成とデータの流れ
- [SECURITY.md](SECURITY.md) — 認証モデルとデータの扱い
- [ROADMAP.md](ROADMAP.md) — 今後の計画
- [CHANGELOG.md](CHANGELOG.md) — 変更履歴
- [CONTRIBUTING.md](CONTRIBUTING.md) — 開発ワークフロー

## ライセンス

MIT
