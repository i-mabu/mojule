// 🖥️ 画面パネル（ヘッダー・接続バナー・ショートカット一覧）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import type { Locale } from "../i18n";
import type { Theme } from "../theme";
import type { Density } from "../density";
import type { AppView } from "../app-view";

export function HeaderSection({ view }: { view: AppView }) {
  const {
    closeShortcuts,
    connection,
    density,
    installPrompt,
    installToHomeScreen,
    locale,
    notificationPermission,
    notificationsEnabled,
    openShortcuts,
    setDensity,
    setLocale,
    setTheme,
    shortcutRows,
    shortcutsOpen,
    t,
    theme,
    toggleNotifications,
    verifyConnection,
  } = view;
  return (
    <>
      {/* ♿ キーボード操作でヘッダーの切替を飛ばして本文へ移れるようにする */}
      <a className="skip-link" href="#main-content">
        {t("本文へスキップ")}
      </a>
      <header className="topbar">
        <div className="brand">
          <span className="mark" aria-hidden="true">
            m
          </span>
          <div>
            <strong>mojuleagent</strong>
            <small>compose intelligence from modules</small>
          </div>
        </div>
        <span className="status">standalone MVP</span>
        <div
          className="display-switches"
          role="group"
          aria-label={t("表示設定")}
        >
          {installPrompt && (
            <button
              type="button"
              className="shortcut-button"
              onClick={() => void installToHomeScreen()}
            >
              {t("ホーム画面に追加")}
            </button>
          )}
          <button
            type="button"
            className="shortcut-button"
            aria-pressed={notificationsEnabled}
            disabled={notificationPermission === "unsupported"}
            title={t(
              "画面を離れている間に実行が終わったらブラウザ通知で知らせます",
            )}
            onClick={() => void toggleNotifications()}
          >
            {notificationPermission === "unsupported"
              ? t("完了通知は未対応")
              : notificationPermission === "denied" && !notificationsEnabled
                ? t("完了通知がブロックされています")
                : notificationsEnabled
                  ? t("完了通知オン")
                  : t("完了通知を有効化")}
          </button>
          <button
            type="button"
            className="shortcut-button"
            aria-haspopup="dialog"
            aria-expanded={shortcutsOpen}
            aria-keyshortcuts="?"
            title={t("ショートカット一覧を開く")}
            onClick={openShortcuts}
          >
            {t("ショートカット")}
          </button>
          <label className="theme-switch">
            {t("テーマ")}
            <select
              aria-label={t("テーマ")}
              value={theme}
              onChange={(event) => setTheme(event.target.value as Theme)}
            >
              <option value="light">{t("ライト")}</option>
              <option value="dark">{t("ダーク")}</option>
            </select>
          </label>
          <label className="density-switch">
            {t("表示密度")}
            <select
              aria-label={t("表示密度")}
              value={density}
              onChange={(event) =>
                setDensity(event.target.value as Density)
              }
            >
              <option value="spacious">{t("ゆったり")}</option>
              <option value="standard">{t("標準")}</option>
              <option value="compact">{t("コンパクト")}</option>
            </select>
          </label>
          <label className="locale-switch">
            {t("表示言語")}
            <select
              aria-label={t("表示言語")}
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
            >
              <option value="ja">日本語</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </header>
      {connection !== "online" && (
        <div
          className={`connection-banner connection-${connection}`}
          role={connection === "offline" ? "alert" : "status"}
          aria-live={connection === "offline" ? "assertive" : "polite"}
        >
          <p>
            {connection === "offline"
              ? t(
                  "接続が切れています。編集と下書きの自動保存は続けられますが、保存・実行・一覧の更新は接続が戻るまでできません。",
                )
              : connection === "checking"
                ? t("接続を確認しています…")
                : t("接続が戻りました。一覧を読み直しています。")}
          </p>
          {connection === "offline" && (
            <button type="button" onClick={() => void verifyConnection()}>
              {t("再試行")}
            </button>
          )}
        </div>
      )}
      {shortcutsOpen && (
        <div
          className="shortcut-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeShortcuts();
          }}
        >
          <div
            className="shortcut-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcut-title"
            aria-describedby="shortcut-description"
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              event.preventDefault();
              event.currentTarget
                .querySelector<HTMLButtonElement>("button")
                ?.focus();
            }}
          >
            <div className="shortcut-dialog-head">
              <h2 id="shortcut-title">{t("キーボードショートカット")}</h2>
              <button type="button" autoFocus onClick={closeShortcuts}>
                {t("閉じる")}
              </button>
            </div>
            <p id="shortcut-description">
              {t("入力中は通常のキー入力を優先し、Ctrl / Cmd 付きの実行・保存と、レシピ編集欄での取り消し・やり直しだけが効きます。")}
            </p>
            <dl className="shortcut-list">
              {shortcutRows.map((row) => (
                <div key={`${row.keys}-${row.description}`}>
                  <dt>
                    <kbd>{row.keys}</kbd>
                  </dt>
                  <dd>{row.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
