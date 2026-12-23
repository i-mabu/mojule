// 📡 接続状態の判定
// ブラウザの online / offline とサーバーへの到達確認を画面側だけで
// 扱い、API 契約は変えない。navigator.onLine が true でもサーバーへ
// 届かない場合があるため、復帰は health 確認を通ってから知らせる。

export type ConnectionState = "online" | "offline" | "checking" | "recovered";

export type ConnectionEvent =
  | "browser-offline"
  | "browser-online"
  | "retry"
  | "health-ok"
  | "health-failed"
  | "recovered-expired";

// 📌 起動時はブラウザの申告だけを見る。到達確認は復帰時と再試行時だけ行い、
// 通常表示へ余分な通信を足さない。
export function initialConnectionState(browserOnline: boolean): ConnectionState {
  return browserOnline ? "online" : "offline";
}

// 🔁 状態遷移。切断中は編集を止めず、復帰確認中だけ再試行を重ねない。
export function nextConnectionState(
  current: ConnectionState,
  event: ConnectionEvent,
): ConnectionState {
  if (event === "browser-offline" || event === "health-failed") {
    return "offline";
  }
  if (event === "browser-online" || event === "retry") {
    return current === "checking" ? current : "checking";
  }
  if (event === "health-ok") {
    return current === "checking" ? "recovered" : current;
  }
  if (event === "recovered-expired") {
    return current === "recovered" ? "online" : current;
  }
  return current;
}

// 🩺 既存の health だけを使い、応答本文や秘密情報は画面へ出さない。
export async function checkServerConnection(
  fetchHealth: typeof fetch = fetch,
): Promise<boolean> {
  try {
    const response = await fetchHealth("/api/health", {
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    return response.ok;
  } catch {
    return false;
  }
}

// ⏳ 復帰通知を出し続けないための表示時間。
export const recoveredNoticeMs = 5000;
