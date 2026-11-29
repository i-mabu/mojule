// ==========================================
// 🏪 マーケットプレイスの型定義
// ==========================================
// カタログ項目はモジュールの Manifest に、配布情報（作者・ライセンス・
// リポジトリ・タグ）を足した形で公開する。

import type { ModuleCategory, ModulePort } from "./module";

export type MarketplaceModule = {
  id: string;
  name: string;
  version: string;
  category: ModuleCategory;
  description: string;
  author: string;
  license: string;
  repository: string;
  tags: string[];
  inputs: ModulePort[];
  outputs: ModulePort[];
};
