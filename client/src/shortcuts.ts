// ⌨️ キーボードショートカット
// 画面側だけで完結し、API 契約は変えない。文字入力中は通常の
// キー入力を邪魔せず、明示的な修飾キー付き操作だけを受け付ける。

export type ShortcutAction =
  | "toggle-help"
  | "close-help"
  | "run"
  | "run-background"
  | "save"
  | "focus-message"
  | "focus-recipe-search"
  | "focus-history-search"
  | "toggle-theme"
  | "cycle-density"
  | "toggle-locale"
  | "undo-recipe"
  | "redo-recipe";

// 📌 判定に必要なキーイベントの最小形（テストしやすいよう分離する）。
export interface ShortcutEventLike {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  target?: unknown;
}

// ✏️ 入力欄・選択欄・編集可能要素では単独キーや Alt 操作を横取りしない。
export function isEditableTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    closest?: unknown;
  };
  if (element.isContentEditable === true) return true;
  if (
    typeof element.tagName === "string" &&
    ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName.toUpperCase())
  )
    return true;
  return (
    typeof element.closest === "function" &&
    Boolean(
      (element.closest as (selector: string) => unknown).call(
        target,
        "input, textarea, select, [contenteditable='true']",
      ),
    )
  );
}

// ↩️ レシピ編集欄の中かどうか。編集欄の Ctrl / Cmd + Z は
// レシピ編集の取り消しに使い、それ以外の入力欄ではブラウザ
// 標準の文字入力の取り消しを横取りしない。
export function isRecipeEditorTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as { closest?: unknown };
  return (
    typeof element.closest === "function" &&
    Boolean(
      (element.closest as (selector: string) => unknown).call(
        target,
        "[data-recipe-editor='true']",
      ),
    )
  );
}

// 🎯 キーイベントを画面操作へ変換する。対象外は null で通常動作に任せる。
export function shortcutAction(
  event: ShortcutEventLike,
): ShortcutAction | null {
  // 🈳 日本語入力の変換中や長押しの繰り返しでは発火させない。
  if (event.isComposing || event.repeat) return null;
  if (event.key === "Escape") return "close-help";

  const primary = event.ctrlKey || event.metaKey;
  if (primary && !event.altKey) {
    if (event.key === "Enter")
      return event.shiftKey ? "run-background" : "run";
    if (!event.shiftKey && event.key.toLowerCase() === "s") return "save";
    // ↩️ 取り消し・やり直しは、入力中でないときとレシピ編集欄の
    // 中だけを受け付ける。他の入力欄では標準の取り消しに任せる。
    const key = event.key.toLowerCase();
    if (key === "z" || (!event.shiftKey && key === "y")) {
      if (
        isEditableTarget(event.target) &&
        !isRecipeEditorTarget(event.target)
      )
        return null;
      return key === "y" || event.shiftKey ? "redo-recipe" : "undo-recipe";
    }
    if (!event.shiftKey && event.key === "/") return "toggle-help";
    return null;
  }
  if (primary) return null;

  // 📌 ここから先は入力中には効かせない。
  if (isEditableTarget(event.target)) return null;
  if (event.altKey) {
    if (event.shiftKey) return null;
    switch (event.code) {
      case "KeyM":
        return "focus-message";
      case "KeyR":
        return "focus-recipe-search";
      case "KeyH":
        return "focus-history-search";
      case "KeyT":
        return "toggle-theme";
      case "KeyD":
        return "cycle-density";
      case "KeyL":
        return "toggle-locale";
      default:
        return null;
    }
  }
  if (event.key === "?") return "toggle-help";
  if (!event.shiftKey && event.key === "/") return "focus-history-search";
  return null;
}
