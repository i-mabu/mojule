// 📏 画面の表示密度（ゆったり／標準／コンパクト）
// 切替は画面側だけで完結し、API 契約は変えない。既定は従来どおり
// 標準で、保存済みの選択がゆったり／コンパクトの場合だけ切り替える。

export type Density = "spacious" | "standard" | "compact";

// 💾 表示密度の保存キー（ブラウザの localStorage のみ）。
export const densityStorageKey = "mojule.density";

// 📌 保存済みの選択がゆったり／コンパクトのときだけ切り替え、それ以外は従来の標準。
export function initialDensity(): Density {
  try {
    const stored = window.localStorage.getItem(densityStorageKey);
    return stored === "spacious" || stored === "compact"
      ? stored
      : "standard";
  } catch {
    return "standard";
  }
}

// 🔁 ショートカット用に、ゆったり → 標準 → コンパクト → ゆったりと巡回する。
export function nextDensity(density: Density): Density {
  if (density === "spacious") return "standard";
  if (density === "standard") return "compact";
  return "spacious";
}

// 🖌️ 表示密度を文書へ反映する（余白は style.css の CSS 変数が担う）。
export function applyDensity(density: Density): void {
  document.documentElement.dataset.density = density;
}
