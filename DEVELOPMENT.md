# DEVELOPMENT

## 前提

- Node.js 20 以上
- pnpm 10（`package.json` の `packageManager` で固定）。npm は対応経路ではない。

## セットアップ

```bash
pnpm install
cp .env.example .env   # 必要に応じて編集
pnpm dev               # http://localhost:3000
```

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `pnpm dev` | 開発サーバー（tsx watch + Vite ミドルウェア） |
| `pnpm build` | クライアントとサーバーを `dist/` へビルド |
| `pnpm start` | 本番モードで起動（要ビルド） |
| `pnpm check` | TypeScript 型チェック |
| `pnpm test` | スモーク/契約/セキュリティテスト（一時データでサーバーを起動） |
| `pnpm test:e2e` | ブラウザ E2E（Chromium が無い環境ではスキップ） |
| `pnpm verify` | 型チェック→テスト→ビルド→成果物確認→E2E を一括実行 |
| `./build.sh` / `build.bat` | テスト込みのフルビルド（成果物パスを表示） |

## 開発時の注意

- テストは必ず一時ディレクトリのデータファイルを使う。開発用の `data/` をテストで汚さないこと。
- API を変更したら `server/openapi.ts`（実体は `server/openapi/` 配下へ分割）と `test/contract.mjs` のプローブを同じ変更で更新する。契約テストが双方向の一致を要求する。
- 認証まわりの挙動（AUTH_REQUIRED のゲート、RBAC、レート制限）を変える場合は、contract.mjs の AUTH_REQUIRED スイートで固定されている期待値と突き合わせること。
- コメントは日本語で、ファイル先頭のバナーと絵文字マーカーの慣例に合わせる。コミットメッセージは英語の Conventional Commits。

## ワークフロー

Issue → ブランチ（`<type>/<issue#>-<slug>`）→ PR（`Closes #n`）→ CI グリーン → Rebase and merge。詳細は CONTRIBUTING.md を参照。
