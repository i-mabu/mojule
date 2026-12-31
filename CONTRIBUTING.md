# コントリビューション

[日本語](CONTRIBUTING.md) | [English](CONTRIBUTING.en.md)

このリポジトリは統一開発ワークフローに従います。作業は一方向に進みます:
**Issue → ブランチ → プルリクエスト → CI グリーン → Rebase and merge**。
`main` への直接 push はワークフローに含まれません。

## ワークフロー

1. **まず Issue を立てる。** すべての変更は、問題や目的を書いた Issue
   から始まります。Issue なしに実装を始めません。
2. **`main` からブランチを切る。** 名前は
   `<type>/<issue-number>-<slug>` 形式
   （例: `feat/12-add-glossary-module`、`fix/9-job-retry-409`）。
3. **英語の Conventional Commits でコミットする:**
   `feat:`、`fix:`、`docs:`、`test:`、`ci:`、`chore:`、`refactor:`。
   1コミット1つの論理変更に保ちます。
4. **`main` 向けにプルリクエストを開き**、`Closes #<number>` で Issue と
   紐付けて、マージ時に自動で閉じるようにします。
5. **CI がグリーンになるまで待つ。** 赤い CI を回避してマージしません。
   原因を直し、チェックを弱めません。
6. **「Rebase and merge」でマージ**して `main` の履歴を直線に保ちます。

## ローカル開発

```bash
pnpm install
pnpm dev        # Vite ミドルウェア付き開発サーバー
pnpm verify     # 型チェック + テスト + ビルド + E2E（CI ゲート）
```

- Node.js 20+ と pnpm 10 が必要です（`packageManager` は
  `package.json` に固定）。npm はこのリポジトリのサポート対象外です。
- プルリクエストを開く前に `pnpm verify` を実行してください。CI と
  同じ手順で、Chromium バイナリがあればブラウザ E2E も含みます
  （無ければきれいにスキップします）。

## プロジェクト固有のルール

- **API 変更は契約も更新する。** エンドポイント、リクエスト／
  レスポンスの形、エラーコードの変更は、同じ PR で
  `server/openapi.ts` と `test/contract.mjs` のプローブを更新します。
  文書化された操作にプローブが無い、またはプローブに対応する操作が
  無いと契約テストが失敗します。
- **認証はサーバー側の保証。** UI で隠すことに頼らず、API が受け付ける
  操作はサーバー側で判定します。`AUTH_REQUIRED=true` のときは
  `POST /api/run` と `POST /api/ask` を含むすべての実行経路が未認証を
  拒否し、その挙動は `test/contract.mjs` の AUTH_REQUIRED スイートで
  固定します。
- **実行時データを git や Docker イメージに入れない。** `data/` 配下の
  ファイル（レシピ、実行履歴、パスワードハッシュとセッション
  ダイジェストを含む `auth.json`）はローカル状態です。`.gitignore` と
  `.dockerignore` が `data/` と `.env` を除外し続けなければならず、
  `test/security.mjs` がそれを固定します。
- **秘密情報をリポジトリに入れない。** API キーとトークンは `.env`
  （`.env.example` 参照）かデプロイ環境に置き、ソース、テスト、
  フィクスチャ、実値入りの文書例には書きません。
- **保存形式は互換性の表面。** `data/` 配下の JSON の形は既存
  デプロイが読みます。変更する場合は `CHANGELOG.md` に移行メモを
  添えます。

## 依存関係

- ロックの正本は `pnpm-lock.yaml`。CI は
  `pnpm install --frozen-lockfile` でロックどおりに入れ、
  `pnpm audit --audit-level high` でロック済み依存を監査します。
- Dependabot は週次で更新を提案します。minor/patch は生態系ごとに
  1 PR へまとめ、major は個別 PR で1件ずつ確認します。
- 手動更新は `pnpm update`（major は `pnpm add <pkg>@<version>`）で
  行い、`package.json` と `pnpm-lock.yaml` を同じコミットに入れて
  `pnpm verify` を通します。
- 戻す場合は更新コミット（`package.json` と `pnpm-lock.yaml` の
  両方）を revert し、`pnpm install --frozen-lockfile` で入れ直します。

## コメントと文書

- ソースコメントは日本語で書き、ファイルごとにバナー見出しと、
  内容に合わせた絵文字マーカーを付けます（例: 認証は 🔐、落とし穴は
  ⚠️）。コミット件名は英語のままです。
- README、CONTRIBUTING、SECURITY は日英二本立てです。日本語は
  `README.md` / `CONTRIBUTING.md` / `SECURITY.md`（正本）、英語は
  `README.en.md` / `CONTRIBUTING.en.md` / `SECURITY.en.md` で、各冒頭に
  言語切替リンクを置きます。片方を変えたら
  もう片方も追随させてください。その他のプロジェクト文書は日本語で
  書きます。設計判断は後から再構成せず、その場で `DESIGN.md` に
  記録します。
