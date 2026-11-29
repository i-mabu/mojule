# RELEASE

## バージョニング

- バージョンは `package.json` の `version` を正とし、OpenAPI の `info.version` とサーバーのフォールバック値も同じ値に揃える。
- 互換を壊す変更でメジャー、機能追加でマイナー、修正でパッチを上げる。

## リリース手順

1. `main` がグリーンであることを確認する（CI と `pnpm verify`）。
2. `package.json` のバージョンを更新し、CHANGELOG.md に当該バージョンの項目を追加する。
3. 変更を通常のワークフロー（Issue → PR → Rebase and merge）で `main` へ入れる。
4. バージョンのタグ（`vX.Y.Z`）を `main` の先端に付ける。
5. リリースノートは CHANGELOG の該当項目を転記する。バイナリの添付はしない（利用者は各自でビルドする）。

## ビルド成果物の確認

```bash
./build.sh        # または build.bat（Windows）
```

テスト込みのフルビルドが走り、`dist/index.js` と `dist/public/` が生成される。Docker イメージは `docker build -t mojuleagent .` で確認する。
