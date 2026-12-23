// 🔔 実行完了のブラウザ通知
// 既定は無効で、画面のボタンから許可した人だけに通知する。
// 選択はこのブラウザにだけ保存し、API 契約・保存データは変えない。
// 結果本文や入力内容は通知へ入れず、成否だけを知らせる。

export type BrowserNotificationPermission =
  | NotificationPermission
  | "unsupported";
export type RunNotificationOutcome = "completed" | "failed" | "cancelled";

// 💾 通知の有効・無効の保存キー（ブラウザの localStorage のみ）。
export const notificationStorageKey = "mojule.notifications";

// 📌 保存済みの選択が明示的に有効な場合だけ有効にし、それ以外は既定の無効。
export function parseNotificationEnabled(value: string | null): boolean {
  return value === "true";
}

// 📌 起動時の選択。保存領域が使えない環境では既定の無効にする。
export function initialNotificationEnabled(): boolean {
  try {
    return parseNotificationEnabled(
      window.localStorage.getItem(notificationStorageKey),
    );
  } catch {
    return false;
  }
}

// 🔐 現在の許可状態。Notification が無い環境は未対応として扱う。
export function currentNotificationPermission(
  api: typeof Notification | undefined =
    typeof Notification === "undefined" ? undefined : Notification,
): BrowserNotificationPermission {
  return api ? api.permission : "unsupported";
}

// 🙋 許可を求めるのは利用者が有効化ボタンを押したときだけにする。
export async function requestNotificationPermission(
  api: typeof Notification | undefined =
    typeof Notification === "undefined" ? undefined : Notification,
): Promise<BrowserNotificationPermission> {
  if (!api) return "unsupported";
  if (api.permission !== "default") return api.permission;
  try {
    return await api.requestPermission();
  } catch {
    return api.permission;
  }
}

// 👀 画面を見ている間は結果がその場で分かるため通知を重ねない。
// 別タブ・別ウィンドウへ移っている場合だけ知らせる。
export function shouldNotifyRun(options: {
  enabled: boolean;
  permission: BrowserNotificationPermission;
  visibilityState: DocumentVisibilityState;
  hasFocus: boolean;
}): boolean {
  return (
    options.enabled &&
    options.permission === "granted" &&
    (options.visibilityState !== "visible" || !options.hasFocus)
  );
}

export interface RunNotification {
  title: string;
  body: string;
  tag: string;
}

// 📣 Service Worker 経由を優先し、使えない環境では通常の通知へ落とす。
// どちらも失敗したら例外にせず、画面表示だけで続ける。
export async function showRunNotification(
  notification: RunNotification,
  options: {
    registration?: Pick<ServiceWorkerRegistration, "showNotification">;
    api?: typeof Notification;
  } = {},
): Promise<boolean> {
  const notificationOptions: NotificationOptions = {
    body: notification.body,
    tag: notification.tag,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: "/" },
  };
  try {
    const registration =
      options.registration ??
      (typeof navigator !== "undefined" && "serviceWorker" in navigator
        ? await navigator.serviceWorker.ready.catch(() => undefined)
        : undefined);
    if (registration) {
      await registration.showNotification(
        notification.title,
        notificationOptions,
      );
      return true;
    }
  } catch {
    // 📌 Service Worker 経由で出せない場合は通常の通知を試す。
  }
  const api =
    options.api ??
    (typeof Notification === "undefined" ? undefined : Notification);
  if (!api || api.permission !== "granted") return false;
  try {
    const shown = new api(notification.title, notificationOptions);
    shown.onclick = () => {
      window.focus();
      shown.close();
    };
    return true;
  } catch {
    return false;
  }
}
