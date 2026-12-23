// 📱 ホーム画面への追加
// マニフェストと Service Worker で追加できる形にし、API 契約は変えない。
// Service Worker は本番ビルドでのみ登録し、開発時の表示へ影響させない。

// 📌 ブラウザが追加を提案できる状態を表すイベント（標準型に無いため自前で持つ）。
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// 🖥️ 既にホーム画面から開いているかどうか。
export function isStandaloneDisplay(
  matchMedia: (query: string) => { matches: boolean } = (query) =>
    window.matchMedia(query),
  navigatorStandalone?: boolean,
): boolean {
  if (navigatorStandalone) return true;
  try {
    return matchMedia("(display-mode: standalone)").matches;
  } catch {
    return false;
  }
}

// 🔁 Service Worker を登録する。失敗しても通常表示は止めない。
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD) return;
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // 📌 登録できない環境（非 HTTPS 等）でも通常の Web 表示は続ける。
    });
  });
}
