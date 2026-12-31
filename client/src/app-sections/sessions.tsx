// 🖥️ 画面パネル（セッション・二要素認証）
// 状態と操作は useAppView が持ち、ここでは表示だけを担う。

import type { AppView } from "../app-view";

export function SessionsSection({ view }: { view: AppView }) {
  const {
    beginTotpSetup,
    changePassword,
    currentPassword,
    dateLocale,
    disableTotp,
    enableTotp,
    newPassword,
    recoveryCodes,
    refreshSessions,
    refreshTotp,
    regenerateRecoveryCodes,
    revokeOtherSessions,
    revokeSession,
    sessionStatus,
    sessions,
    setCurrentPassword,
    setNewPassword,
    setTotpCode,
    setTotpPassword,
    t,
    totpCode,
    totpMessage,
    totpPassword,
    totpSecret,
    totpStatus,
    totpUri,
  } = view;
  return (
    <>
      <section className="saved-panel" aria-labelledby="sessions-title">
        <div className="section-title">
          <h2 id="sessions-title">SESSIONS</h2>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          {t("ログイン中の自分のセッションを確認・失効できます。 パスワードを変更すると、現在のセッション以外はすべて失効します。 API キーではセッション管理とパスワード変更はできません。")}
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshSessions}>
            {t("セッションを表示")}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={revokeOtherSessions}
          >
            {t("他のセッションをすべて失効")}
          </button>
          <input
            aria-label={t("現在のパスワード")}
            type="password"
            autoComplete="current-password"
            placeholder={t("現在のパスワード")}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          <input
            aria-label={t("新しいパスワード")}
            type="password"
            autoComplete="new-password"
            placeholder={t("新しいパスワード（8 文字以上）")}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
          />
          <button
            type="button"
            className="secondary"
            onClick={changePassword}
            disabled={!currentPassword || newPassword.length < 8}
          >
            {t("パスワードを変更")}
          </button>
        </div>
        {sessionStatus && <p className="marketplace-status" role="status">{sessionStatus}</p>}
        {sessions.length > 0 && (
          <div className="saved-grid">
            {sessions.map((session) => (
              <article key={session.id} className="trigger-card">
                <b>
                  {session.current
                    ? t("現在のセッション")
                    : t("セッション")}
                </b>
                <small>{session.userAgent || t("User-Agent 不明")}</small>
                <span>
                  {session.createdAt
                    ? t("発行 {date} · ", {
                        date: new Date(session.createdAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {session.lastUsedAt
                    ? t("最終利用 {date} · ", {
                        date: new Date(session.lastUsedAt).toLocaleString(
                          dateLocale,
                        ),
                      })
                    : ""}
                  {t("有効期限 {date}", {
                    date: new Date(session.expiresAt).toLocaleString(
                      dateLocale,
                    ),
                  })}
                </span>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => revokeSession(session.id)}
                >
                  {t("失効")}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="saved-panel" aria-labelledby="two-factor-auth-title">
        <div className="section-title">
          <h2 id="two-factor-auth-title">TWO-FACTOR AUTH</h2>
          <b>login session only</b>
        </div>
        <p className="empty-state">
          {t("認証アプリの 6 桁コード（TOTP）による二要素認証を任意で 有効化できます。有効化後はログイン時にパスワードへ加えて コード（または 1 回限りのリカバリーコード）が必要です。 秘密鍵とリカバリーコードは発行直後だけ表示されます。 API キーでは設定・無効化はできません。")}
        </p>
        <div className="history-tools">
          <button type="button" className="secondary" onClick={refreshTotp}>
            {t("状態を表示")}
          </button>
          <input
            aria-label={t("二要素認証用の現在のパスワード")}
            type="password"
            autoComplete="current-password"
            placeholder={t("現在のパスワード")}
            value={totpPassword}
            onChange={(event) => setTotpPassword(event.target.value)}
          />
          <input
            aria-label={t("二要素認証コード")}
            autoComplete="one-time-code"
            inputMode="numeric"
            placeholder={t("6 桁コード／リカバリーコード")}
            value={totpCode}
            onChange={(event) => setTotpCode(event.target.value)}
          />
          {!totpStatus?.enabled && (
            <button
              type="button"
              className="secondary"
              onClick={beginTotpSetup}
              disabled={!totpPassword}
            >
              {t("設定を開始")}
            </button>
          )}
          {!totpStatus?.enabled && totpSecret && (
            <button
              type="button"
              className="secondary"
              onClick={enableTotp}
              disabled={!totpCode}
            >
              {t("有効化")}
            </button>
          )}
          {totpStatus?.enabled && (
            <>
              <button
                type="button"
                className="secondary"
                onClick={regenerateRecoveryCodes}
                disabled={!totpPassword || !totpCode}
              >
                {t("リカバリーコードを再発行")}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={disableTotp}
                disabled={!totpPassword || !totpCode}
              >
                {t("無効化")}
              </button>
            </>
          )}
        </div>
        {totpMessage && <p className="marketplace-status" role="status">{totpMessage}</p>}
        {totpSecret && (
          <p className="empty-state">
            {t("秘密鍵: ")} <code>{totpSecret}</code>
            <br />
            {t("登録 URI: ")} <code>{totpUri}</code>
          </p>
        )}
        {recoveryCodes.length > 0 && (
          <p className="empty-state">
            {t("リカバリーコード: ")}{" "}
            {recoveryCodes.map((code) => (
              <code key={code}>{code} </code>
            ))}
          </p>
        )}
      </section>
    </>
  );
}
