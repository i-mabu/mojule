// 🎨 画面のテーマ（ライト／ダーク）
// 切替は画面側だけで完結し、API 契約は変えない。既定は従来どおり
// ライトで、保存済みの選択がダークの場合だけダークで開く。

export type Theme = "light" | "dark";

// 💾 テーマの保存キー（ブラウザの localStorage のみ）。
export const themeStorageKey = "mojule.theme";

// 📌 保存済みの選択がダークのときだけダークにし、それ以外は従来のライト。
export function initialTheme(): Theme {
  try {
    return window.localStorage.getItem(themeStorageKey) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

// 🖌️ テーマを文書へ反映する（配色は style.css の CSS 変数が担う）。
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const themeColor = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (themeColor)
    themeColor.content = theme === "dark" ? "#0f1511" : "#f5f7f3";
}
