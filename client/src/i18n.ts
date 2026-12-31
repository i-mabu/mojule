// 🌐 画面の表示言語（日本語／英語）
// 切替は画面側だけで完結し、API 契約は変えない。日本語原文を
// キーにし、英語表示のときだけ辞書で差し替える。辞書に無い文言
// （サーバー応答・利用者データ・外部カタログ等）は原文のまま出す。
// 既定は従来どおり日本語で、選択はこのブラウザにだけ保存する。

import { englishCommon } from "./i18n/common";
import { englishHistory } from "./i18n/history";
import { englishSaved } from "./i18n/saved";
import { englishWorkspace } from "./i18n/workspace";
import { englishAudit } from "./i18n/audit";
import { englishStatus } from "./i18n/status";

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
// 分割先の辞書を元の並び順で重ねるため、重複キーは後勝ちのまま。
const english: Record<string, string> = {
  ...englishCommon,
  ...englishHistory,
  ...englishSaved,
  ...englishWorkspace,
  ...englishAudit,
  ...englishStatus,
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
