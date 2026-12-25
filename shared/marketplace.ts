// 🏪 マーケットプレイスの型定義
// カタログ項目はモジュールの Manifest に、配布情報（作者・ライセンス・
// リポジトリ・タグ）を足した形で公開する。外部カタログの項目は
// メタデータ表示と既存モジュールへの対応付けだけを行い、
// 外部コードの取得・実行はしない。

import type { ModuleCategory, ModulePort } from "./module";

// 📌 カタログ項目の出所。同梱はサーバー内蔵、外部は環境変数で
// 明示したカタログ URL から検証を通して取り込んだ項目。
export type MarketplaceSource = "bundled" | "external";

export type MarketplaceModule = {
  id: string;
  // 🔗 対応する既存モジュール ID。外部項目で未指定、または
  // 未登録モジュールを指す場合はメタデータ表示のみになる。
  moduleId?: string;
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
  source: MarketplaceSource;
  // ✅ レシピへ追加できるか（対応モジュールが登録済みか）。
  available: boolean;
};

// 📊 外部カタログの取得状態。URL のクエリや認証情報は含めない。
export type MarketplaceCatalogStatus = {
  external: "disabled" | "ok" | "failed";
  externalCount: number;
  rejectedCount: number;
  fetchedAt?: string;
  source?: string;
};

export type MarketplaceResponse = {
  modules: MarketplaceModule[];
  catalog: MarketplaceCatalogStatus;
  // 🔎 絞り込み後の件数と、絞り込み前の全件数。
  total: number;
  totalAll: number;
  // 🏷️ 選択肢用の集計。絞り込み前の全件から数えるため、
  // 絞り込み中も選択肢が消えない。
  categories: { category: ModuleCategory; count: number }[];
  tags: { tag: string; count: number }[];
  authors: { author: string; count: number }[];
  licenses: { license: string; count: number }[];
  versions: { version: string; count: number }[];
  counts: {
    source: { bundled: number; external: number };
    available: { available: number; unavailable: number };
    tags: { with: number; without: number };
    linked: { with: number; without: number };
    requiredInput: { with: number; without: number };
    profiles: {
      bundledAvailable: number;
      bundledUnavailable: number;
      externalAvailable: number;
      externalUnavailable: number;
    };
    detailCategories: {
      bundledAvailableTagged: number;
      bundledAvailableUntagged: number;
      bundledUnavailableTagged: number;
      bundledUnavailableUntagged: number;
      externalAvailableTagged: number;
      externalAvailableUntagged: number;
      externalUnavailableTagged: number;
      externalUnavailableUntagged: number;
    };
    extendedCategories: { value: string; count: number }[];
    idSegments: { segments: number; count: number }[];
    fullCategories: { value: string; count: number }[];
    idSegmentLengths: {
      first: { length: number; count: number }[];
      last: { length: number; count: number }[];
    };
    completeCategories: { value: string; count: number }[];
    categoryLengths: { length: number; count: number }[];
    versionLengths: { length: number; count: number }[];
    shapes: {
      multiMulti: number;
      multiSingle: number;
      multiNone: number;
      singleMulti: number;
      singleSingle: number;
      singleNone: number;
      noneMulti: number;
      noneSingle: number;
      noneNone: number;
    };
  };
};
