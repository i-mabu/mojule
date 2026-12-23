// 🔐 認証・ワークスペース・API キー
// 保存先は AUTH_FILE（既定: data/auth.json）。
// パスワードは scrypt ハッシュ、セッションと招待と API キーは
// SHA-256 ハッシュだけを保存し、生の値は保存しない。
// 読み取り専用の照会は直列化キューを通さない（書き込みが rename で
// 原子的であり、完全なファイルのどちらかを読むため安全）。

import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt as nodeScrypt,
  timingSafeEqual,
} from "node:crypto";
import path from "node:path";
import { promisify } from "node:util";
import { createJsonStore } from "./store";
import {
  API_KEY_RATE_LIMIT_MAX,
  API_KEY_SCOPES,
  type ApiKeyScope,
} from "../shared/validation";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  normalizeRecoveryCode,
  totpUri,
  verifyTotpCode,
} from "./totp";

export type { ApiKeyScope };

const scrypt = promisify(nodeScrypt);
const filePath =
  process.env.AUTH_FILE || path.resolve(process.cwd(), "data/auth.json");
// 🕐 セッションの有効期限。既定 7 日で、環境変数で 1〜365 日へ
// 変えられる。不正な値は設定ミスに気付けるよう起動時に止める
// （保持上限と同じ扱い）。既存セッションの期限は遡って変えない。
function sessionTtlDaysEnv() {
  const raw = process.env.MOJULE_SESSION_TTL_DAYS;
  if (raw === undefined || raw.trim() === "") return 7;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 365)
    throw new Error(
      "MOJULE_SESSION_TTL_DAYS must be an integer between 1 and 365",
    );
  return value;
}
export const sessionTtlDays = sessionTtlDaysEnv();
const SESSION_TTL_MS = sessionTtlDays * 24 * 60 * 60 * 1000;
// 🔐 ログイン試行の保護。既存の IP 単位レート制限（認証系 20 回/分）に
// 加え、メールアドレスと送信元 IP の組ごとに失敗を数える。組で数える
// ことで、攻撃者が他人のアカウントを別 IP から締め出せないようにする。
// 閾値 0 で無効化でき、不正な値は起動時に止める。
function loginLockoutEnv(
  name: string,
  fallback: number,
  min: number,
  max: number,
) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return value;
}
export const loginLockout = {
  maxFailures: loginLockoutEnv("MOJULE_LOGIN_MAX_FAILURES", 5, 0, 100),
  lockoutMinutes: loginLockoutEnv(
    "MOJULE_LOGIN_LOCKOUT_MINUTES",
    15,
    1,
    1440,
  ),
  failureWindowMinutes: loginLockoutEnv(
    "MOJULE_LOGIN_FAILURE_WINDOW_MINUTES",
    15,
    1,
    1440,
  ),
};
const MAX_LOGIN_ATTEMPTS = 1000;
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type Role = "owner" | "editor" | "viewer";
export type User = {
  id: string;
  email: string;
  name: string;
  workspaceId: string;
  role: Role;
  createdAt: string;
};
// 🔐 二要素認証の保存形。秘密鍵は検証に必要なため auth.json 内に
// だけ置き、応答・ログ・バックアップへは出さない。リカバリー
// コードは SHA-256 ハッシュだけを保存し、1 回使うと消える。
type TotpState = {
  secret: string;
  enabledAt: string;
  recoveryCodeHashes: string[];
  // 🔁 再送防止。最後に使った期間カウンタ以前のコードは拒否する。
  lastUsedCounter?: number;
};
type StoredUser = User & {
  passwordHash: string;
  salt: string;
  totp?: TotpState;
  // ⏳ 設定開始中（未有効化）の秘密鍵。期限を過ぎたら使えない。
  pendingTotp?: { secret: string; expiresAt: string };
};
type Session = {
  tokenHash: string;
  userId: string;
  expiresAt: string;
  // 🪪 一覧・失効で指すための公開 ID と発行・最終利用時刻。
  // 導入前の既存セッションには無く、ID はダイジェスト先頭から
  // 決定的に導く（生トークンの復元には使えない）。
  id?: string;
  createdAt?: string;
  lastUsedAt?: string;
  // 🌐 発行時の User-Agent（切り詰めて保存）。自分の端末の
  // 見分け用で、認可の判定には使わない。
  userAgent?: string;
};
export type PublicSession = {
  id: string;
  current: boolean;
  createdAt: string | null;
  lastUsedAt: string | null;
  expiresAt: string;
  userAgent: string | null;
};
type Invitation = {
  tokenHash: string;
  workspaceId: string;
  email: string;
  name: string;
  role: Exclude<Role, "owner">;
  // 🕒 一覧導入前の招待には発行日時が無い場合がある。
  createdAt?: string;
  expiresAt: string;
};
// ✉️ 招待一覧の公開形。トークンとそのダイジェストは含めない。
export type PublicInvitation = {
  email: string;
  name: string;
  role: Exclude<Role, "owner">;
  createdAt: string | null;
  expiresAt: string;
  status: "active" | "expired";
};
type ApiKey = {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  keyHash: string;
  // 🔑 スコープ導入前の既存キーは未記録で、従来どおり全権として扱う。
  scopes?: ApiKeyScope[];
  // ⏱️ 1 分あたりの上限。未記録（未指定の発行と既存キー）は制限なし。
  rateLimitPerMinute?: number;
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
// 🔐 ログイン失敗の記録。メールアドレスと IP は生で保存せず、
// 組のダイジェストだけを持つ。登録済みの場合だけ userId を付け、
// パスワード変更時の解除と監査ログの宛先に使う。
type LoginAttempt = {
  keyHash: string;
  userId?: string;
  failures: number;
  windowStartedAt: string;
  updatedAt: string;
  lockedUntil?: string;
};
// 🔒 ロック中のログイン拒否。監査ログへ渡す情報は、登録済み
// アカウントの場合だけ持つ（未登録の試行で監査ログを埋めない）。
export class LoginLockedError extends Error {
  readonly retryAfterSeconds: number;
  readonly newlyLocked: boolean;
  readonly failures: number;
  readonly auditUser: User | null;
  constructor(options: {
    retryAfterSeconds: number;
    newlyLocked: boolean;
    failures: number;
    auditUser: User | null;
  }) {
    super("LOGIN_LOCKED");
    this.name = "LoginLockedError";
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.newlyLocked = options.newlyLocked;
    this.failures = options.failures;
    this.auditUser = options.auditUser;
  }
}
// 🔐 パスワードは合っているが二要素コードが未入力のログイン。
// 失敗としては数えず、コード入力を促す応答に使う。
export class TotpRequiredError extends Error {
  constructor() {
    super("TOTP_REQUIRED");
    this.name = "TotpRequiredError";
  }
}
type AuthData = {
  users: StoredUser[];
  sessions: Session[];
  workspaces: Array<{ id: string; name: string; createdAt: string }>;
  invitations?: Invitation[];
  apiKeys?: ApiKey[];
  loginAttempts?: LoginAttempt[];
};

const store = createJsonStore<AuthData>(filePath, () => ({
  users: [],
  sessions: [],
  workspaces: [],
  invitations: [],
}));
const readData = store.read;
const writeData = store.write;
const serialized = store.serialized;

function publicUser(user: StoredUser): User {
  const {
    passwordHash: _hash,
    salt: _salt,
    totp: _totp,
    pendingTotp: _pendingTotp,
    ...safe
  } = user;
  return safe;
}
function hashOf(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
async function hashPassword(password: string, salt: string) {
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return derived.toString("hex");
}
function newToken() {
  return randomBytes(32).toString("base64url");
}
const TOTP_SETUP_TTL_MS = 10 * 60 * 1000;
// 🔑 現在のパスワードの照合。長さが壊れた保存値でも例外にしない。
async function passwordMatches(user: StoredUser, password: string) {
  const expected = Buffer.from(user.passwordHash, "hex");
  const actual = Buffer.from(await hashPassword(password, user.salt), "hex");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
// 🛟 リカバリーコードの保存形（正規化してハッシュ化）。
function recoveryCodeHash(code: string) {
  return hashOf(normalizeRecoveryCode(code));
}
function issueRecoveryCodes(user: StoredUser) {
  const codes = generateRecoveryCodes();
  if (user.totp) user.totp.recoveryCodeHashes = codes.map(recoveryCodeHash);
  return codes;
}
// ✅ 二要素コード（TOTP かリカバリーコード）の照合。成功時は
// 再送防止カウンタの更新・リカバリーコードの消費まで行う。
// 呼び出し側は同じデータで writeData すること。
function consumeTotpCode(
  user: StoredUser,
  code: string,
): "totp" | "recovery" | null {
  if (!user.totp) return null;
  const counter = verifyTotpCode(
    user.totp.secret,
    code,
    user.totp.lastUsedCounter,
  );
  if (counter !== null) {
    user.totp.lastUsedCounter = counter;
    return "totp";
  }
  const hash = recoveryCodeHash(code);
  const index = user.totp.recoveryCodeHashes.indexOf(hash);
  if (index >= 0) {
    user.totp.recoveryCodeHashes.splice(index, 1);
    return "recovery";
  }
  return null;
}
// 🚪 現在のセッション以外を失効し、件数を返す。
function revokeOtherSessionsOf(
  data: AuthData,
  userId: string,
  currentToken?: string,
) {
  const currentHash = currentToken ? hashOf(currentToken) : undefined;
  const before = data.sessions.length;
  data.sessions = data.sessions.filter(
    (session) =>
      session.userId !== userId || session.tokenHash === currentHash,
  );
  return before - data.sessions.length;
}
// 🔑 スコープの正規化。admin は全権、write / run は read を含む形に
// そろえ、保存値そのものが有効範囲になるようにする。未指定（発行時の
// 省略と既存キー）は従来互換で全権とする。
export function normalizeApiKeyScopes(
  scopes?: readonly ApiKeyScope[],
): ApiKeyScope[] {
  if (!scopes || scopes.includes("admin")) return [...API_KEY_SCOPES];
  const granted = new Set<ApiKeyScope>(scopes);
  if (granted.has("write") || granted.has("run")) granted.add("read");
  return API_KEY_SCOPES.filter((scope) => granted.has(scope));
}
function storedApiKeyScopes(key: ApiKey): ApiKeyScope[] {
  if (!key.scopes) return [...API_KEY_SCOPES];
  // 🔑 手編集等で未知の値が混ざっても権限へは変換しない。
  const known = key.scopes.filter((scope) =>
    (API_KEY_SCOPES as readonly string[]).includes(scope),
  );
  return normalizeApiKeyScopes(known);
}
// ⏱️ 保存値の上限を検証する。手編集等で範囲外の値が混ざっても
// 意図しない制限（や無制限化）に変換せず、制限なしとして扱う。
function storedApiKeyRateLimit(key: ApiKey): number | null {
  const value = key.rateLimitPerMinute;
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > API_KEY_RATE_LIMIT_MAX
  )
    return null;
  return value;
}
function publicInvitation(
  invitation: Invitation,
  now = Date.now(),
): PublicInvitation {
  return {
    email: invitation.email,
    name: invitation.name,
    role: invitation.role,
    createdAt: invitation.createdAt || null,
    expiresAt: invitation.expiresAt,
    status:
      new Date(invitation.expiresAt).getTime() > now ? "active" : "expired",
  };
}
function publicApiKey(key: ApiKey) {
  const { keyHash: _hash, ...safe } = key;
  return {
    ...safe,
    scopes: storedApiKeyScopes(key),
    rateLimitPerMinute: storedApiKeyRateLimit(key),
  };
}
function sessionId(session: Session) {
  return session.id || session.tokenHash.slice(0, 16);
}
function publicSession(
  session: Session,
  currentTokenHash?: string,
): PublicSession {
  return {
    id: sessionId(session),
    current: session.tokenHash === currentTokenHash,
    createdAt: session.createdAt || null,
    lastUsedAt: session.lastUsedAt || null,
    expiresAt: session.expiresAt,
    userAgent: session.userAgent || null,
  };
}
function isLive(session: Session) {
  return new Date(session.expiresAt).getTime() > Date.now();
}
// 🕐 セッション発行時に期限切れを掃除し、ファイルの肥大化を防ぐ。
function addSession(data: AuthData, user: StoredUser, userAgent?: string) {
  const token = newToken();
  // 🕐 発行時刻と期限は同じ時刻から数える（ミリ秒のずれを作らない）。
  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  data.sessions = data.sessions.filter(isLive);
  data.sessions.push({
    id: randomUUID(),
    tokenHash: hashOf(token),
    userId: user.id,
    createdAt: now,
    lastUsedAt: now,
    ...(userAgent ? { userAgent: userAgent.slice(0, 200) } : {}),
    expiresAt: new Date(nowMs + SESSION_TTL_MS).toISOString(),
  });
  return token;
}
function buildUser(
  email: string,
  name: string,
  role: Role,
  workspaceId: string,
  password: string,
) {
  const salt = randomBytes(16).toString("hex");
  const base: StoredUser = {
    id: randomUUID(),
    email: email.trim().toLowerCase(),
    name: name.trim(),
    workspaceId,
    role,
    createdAt: new Date().toISOString(),
    salt,
    passwordHash: "",
  };
  return hashPassword(password, salt).then((passwordHash) => ({
    ...base,
    passwordHash,
  }));
}

// 🧹 期限切れの失敗記録を落とす。ロック期限を過ぎた記録は
// 失敗回数ごと消え、それが自動解除になる。件数上限を超えたら
// ロック中でない古い記録から捨てる（ファイルの肥大化防止）。
function pruneLoginAttempts(data: AuthData, nowMs: number) {
  const windowMs = loginLockout.failureWindowMinutes * 60_000;
  let attempts = (data.loginAttempts || []).filter((attempt) => {
    if (attempt.lockedUntil)
      return new Date(attempt.lockedUntil).getTime() > nowMs;
    return new Date(attempt.windowStartedAt).getTime() + windowMs > nowMs;
  });
  if (attempts.length > MAX_LOGIN_ATTEMPTS) {
    const byAge = [...attempts].sort((a, b) =>
      a.updatedAt.localeCompare(b.updatedAt),
    );
    const drop = new Set<string>();
    for (const attempt of byAge) {
      if (attempts.length - drop.size <= MAX_LOGIN_ATTEMPTS) break;
      if (!attempt.lockedUntil) drop.add(attempt.keyHash);
    }
    for (const attempt of byAge) {
      if (attempts.length - drop.size <= MAX_LOGIN_ATTEMPTS) break;
      drop.add(attempt.keyHash);
    }
    attempts = attempts.filter((attempt) => !drop.has(attempt.keyHash));
  }
  data.loginAttempts = attempts;
  return attempts;
}

export const auth = {
  register: (
    email: string,
    password: string,
    name: string,
    userAgent?: string,
    source = "unknown",
  ) =>
    serialized(async () => {
      const data = await readData();
      const normalized = email.trim().toLowerCase();
      if (data.users.some((user) => user.email === normalized))
        throw new Error("EMAIL_ALREADY_REGISTERED");
      const user = await buildUser(
        normalized,
        name,
        "owner",
        randomUUID(),
        password,
      );
      data.users.push(user);
      // 🔓 未登録時の失敗でロックされていても、登録直後の
      // ログインは妨げない。
      const keyHash = hashOf(`${normalized}\0${source || "unknown"}`);
      data.loginAttempts = (data.loginAttempts || []).filter(
        (attempt) => attempt.keyHash !== keyHash,
      );
      data.workspaces.push({
        id: user.workspaceId,
        name: `${user.name} workspace`,
        createdAt: user.createdAt,
      });
      const token = addSession(data, user, userAgent);
      await writeData(data);
      return { user: publicUser(user), token };
    }),
  login: (
    email: string,
    password: string,
    userAgent?: string,
    source = "unknown",
    totpCode?: string,
  ) =>
    serialized(async () => {
      const data = await readData();
      const normalized = email.trim().toLowerCase();
      const nowMs = Date.now();
      const attempts = pruneLoginAttempts(data, nowMs);
      const keyHash = hashOf(`${normalized}\0${source || "unknown"}`);
      const attempt = attempts.find((item) => item.keyHash === keyHash);
      const user = data.users.find((item) => item.email === normalized);
      // 🔒 ロック中はパスワードが合っていても拒否し、試行で
      // ロック期限を延ばさない（期限が来れば必ず解除される）。
      // 未登録メールも同じ組で数えるため、ロック応答から
      // 登録有無は分からない。
      if (
        loginLockout.maxFailures > 0 &&
        attempt?.lockedUntil &&
        new Date(attempt.lockedUntil).getTime() > nowMs
      )
        throw new LoginLockedError({
          retryAfterSeconds: Math.max(
            1,
            Math.ceil(
              (new Date(attempt.lockedUntil).getTime() - nowMs) / 1000,
            ),
          ),
          newlyLocked: false,
          failures: attempt.failures,
          auditUser: user ? publicUser(user) : null,
        });
      // 🔐 未登録のメールでもダミー salt でハッシュ計算し、応答時間から
      // 登録有無を推測させない。保存済みハッシュの長さが壊れていても
      // timingSafeEqual の例外で 500 にしないよう長さを確認する。
      const expected = user
        ? Buffer.from(user.passwordHash, "hex")
        : Buffer.alloc(64);
      const actual = Buffer.from(
        await hashPassword(password, user?.salt || "0".repeat(32)),
        "hex",
      );
      const matches =
        expected.length === actual.length && timingSafeEqual(expected, actual);
      // 🔒 失敗の記録とロック判定。パスワード誤りと二要素コード
      // 誤りの両方で同じ数え方にする。
      const recordFailure = async (): Promise<never> => {
        if (loginLockout.maxFailures === 0)
          throw new Error("INVALID_CREDENTIALS");
        const now = new Date(nowMs).toISOString();
        const record: LoginAttempt = attempt || {
          keyHash,
          failures: 0,
          windowStartedAt: now,
          updatedAt: now,
        };
        record.failures += 1;
        record.updatedAt = now;
        if (user) record.userId = user.id;
        else delete record.userId;
        if (!attempt) attempts.push(record);
        data.loginAttempts = attempts;
        if (record.failures >= loginLockout.maxFailures) {
          record.lockedUntil = new Date(
            nowMs + loginLockout.lockoutMinutes * 60_000,
          ).toISOString();
          await writeData(data);
          throw new LoginLockedError({
            retryAfterSeconds: loginLockout.lockoutMinutes * 60,
            newlyLocked: true,
            failures: record.failures,
            auditUser: user ? publicUser(user) : null,
          });
        }
        await writeData(data);
        throw new Error("INVALID_CREDENTIALS");
      };
      if (!user || !matches) return recordFailure();
      // 🔐 二要素認証が有効な利用者は、パスワードに加えて
      // 認証アプリのコードかリカバリーコードが要る。未入力は
      // 失敗として数えず入力を促し、誤りは失敗として数える。
      let usedRecoveryCode = false;
      if (user.totp) {
        if (!totpCode) throw new TotpRequiredError();
        const consumed = consumeTotpCode(user, totpCode);
        if (!consumed) return recordFailure();
        usedRecoveryCode = consumed === "recovery";
      }
      // ✅ 成功したらその組の失敗記録を消す。
      data.loginAttempts = attempts.filter(
        (item) => item.keyHash !== keyHash,
      );
      const token = addSession(data, user, userAgent);
      await writeData(data);
      return {
        user: publicUser(user),
        token,
        usedRecoveryCode,
        recoveryCodesRemaining: user.totp
          ? user.totp.recoveryCodeHashes.length
          : null,
      };
    }),
  // 🪪 Cookie セッションそのものの解決。セッション管理・パスワード
  // 変更は API キーでは行えないため、キー解決とは分けて持つ。
  sessionFromToken: async (token?: string) => {
    if (!token) return null;
    const data = await readData();
    const tokenHash = hashOf(token);
    const session = data.sessions.find(
      (item) => item.tokenHash === tokenHash && isLive(item),
    );
    const user =
      session && data.users.find((item) => item.id === session.userId);
    if (!session || !user) return null;
    // 💾 最終利用時刻の更新は API キーと同じく 1 時間以上古い
    // 場合だけにし、毎リクエスト auth.json を書き換えない。
    if (
      !session.lastUsedAt ||
      Date.now() - new Date(session.lastUsedAt).getTime() > 60 * 60 * 1000
    ) {
      void serialized(async () => {
        const fresh = await readData();
        const freshSession = fresh.sessions.find(
          (item) => item.tokenHash === tokenHash && isLive(item),
        );
        if (!freshSession) return;
        freshSession.lastUsedAt = new Date().toISOString();
        await writeData(fresh);
      }).catch(() => undefined);
    }
    return { user: publicUser(user), session: publicSession(session, tokenHash) };
  },
  userFromToken: async (token?: string) =>
    (await auth.sessionFromToken(token))?.user || null,
  // 📋 自分の有効なセッションだけを新しい順に返す。
  // トークンダイジェストは含めない。
  listSessions: async (userId: string, currentToken?: string) => {
    const data = await readData();
    const currentHash = currentToken ? hashOf(currentToken) : undefined;
    return data.sessions
      .filter((session) => session.userId === userId && isLive(session))
      .map((session) => publicSession(session, currentHash))
      .sort((a, b) =>
        (b.createdAt || b.expiresAt).localeCompare(a.createdAt || a.expiresAt),
      );
  },
  // 🚪 自分のセッションを 1 件失効する。他人の ID は存在しない
  // ものとして扱い、所有の有無を漏らさない。
  revokeSession: (userId: string, id: string, currentToken?: string) =>
    serialized(async () => {
      const data = await readData();
      const target = data.sessions.find(
        (session) =>
          session.userId === userId &&
          isLive(session) &&
          sessionId(session) === id,
      );
      if (!target) return null;
      data.sessions = data.sessions.filter((session) => session !== target);
      await writeData(data);
      return {
        current: Boolean(
          currentToken && target.tokenHash === hashOf(currentToken),
        ),
      };
    }),
  // 🚪 現在のセッション以外をすべて失効する。
  revokeOtherSessions: (userId: string, currentToken?: string) =>
    serialized(async () => {
      const data = await readData();
      const currentHash = currentToken ? hashOf(currentToken) : undefined;
      const before = data.sessions.length;
      data.sessions = data.sessions.filter(
        (session) =>
          session.userId !== userId || session.tokenHash === currentHash,
      );
      const revoked = before - data.sessions.length;
      if (revoked > 0) await writeData(data);
      return revoked;
    }),
  // 🔑 パスワード変更。現在のパスワード確認を通った場合だけ
  // ハッシュを差し替え、現在のセッション以外をすべて失効する。
  changePassword: (
    userId: string,
    currentPassword: string,
    newPassword: string,
    currentToken?: string,
  ) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find((item) => item.id === userId);
      if (!user || !(await passwordMatches(user, currentPassword)))
        throw new Error("INVALID_CREDENTIALS");
      user.salt = randomBytes(16).toString("hex");
      user.passwordHash = await hashPassword(newPassword, user.salt);
      const revokedSessions = revokeOtherSessionsOf(
        data,
        userId,
        currentToken,
      );
      // 🔓 パスワードを変えたら、その利用者のロック・失敗記録も
      // 解除する（正規利用者が締め出されたままにならない）。
      data.loginAttempts = (data.loginAttempts || []).filter(
        (attempt) => attempt.userId !== userId,
      );
      await writeData(data);
      return { revokedSessions };
    }),
  // 🔐 二要素認証の状態。秘密鍵やリカバリーコードは含めない。
  totpStatus: async (userId: string) => {
    const user = (await readData()).users.find((item) => item.id === userId);
    if (!user) return null;
    return {
      enabled: Boolean(user.totp),
      enabledAt: user.totp?.enabledAt || null,
      recoveryCodesRemaining: user.totp
        ? user.totp.recoveryCodeHashes.length
        : 0,
      setupPending: Boolean(
        user.pendingTotp &&
          new Date(user.pendingTotp.expiresAt).getTime() > Date.now(),
      ),
    };
  },
  // 🔐 設定開始。現在のパスワード確認を通った場合だけ新しい
  // 秘密鍵を発行し、この応答で一度だけ返す。有効化までは
  // ログインに影響しない。
  beginTotpSetup: (userId: string, password: string) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find((item) => item.id === userId);
      if (!user || !(await passwordMatches(user, password)))
        throw new Error("INVALID_CREDENTIALS");
      if (user.totp) throw new Error("TOTP_ALREADY_ENABLED");
      const secret = generateTotpSecret();
      const expiresAt = new Date(Date.now() + TOTP_SETUP_TTL_MS).toISOString();
      user.pendingTotp = { secret, expiresAt };
      await writeData(data);
      return { secret, otpauthUri: totpUri(secret, user.email), expiresAt };
    }),
  // 🔐 有効化。認証アプリのコードで秘密鍵の登録を確認できた
  // 場合だけ有効にし、リカバリーコードを一度だけ返す。
  // 他のセッションは失効する。
  enableTotp: (userId: string, code: string, currentToken?: string) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find((item) => item.id === userId);
      if (!user) throw new Error("INVALID_CREDENTIALS");
      if (user.totp) throw new Error("TOTP_ALREADY_ENABLED");
      if (
        !user.pendingTotp ||
        new Date(user.pendingTotp.expiresAt).getTime() <= Date.now()
      )
        throw new Error("TOTP_SETUP_NOT_FOUND");
      const counter = verifyTotpCode(user.pendingTotp.secret, code);
      if (counter === null) throw new Error("INVALID_TOTP_CODE");
      user.totp = {
        secret: user.pendingTotp.secret,
        enabledAt: new Date().toISOString(),
        recoveryCodeHashes: [],
        // 🔁 有効化に使ったコードをログインで再送できないようにする。
        lastUsedCounter: counter,
      };
      delete user.pendingTotp;
      const recoveryCodes = issueRecoveryCodes(user);
      const revokedSessions = revokeOtherSessionsOf(
        data,
        userId,
        currentToken,
      );
      await writeData(data);
      return { recoveryCodes, revokedSessions };
    }),
  // 🔐 無効化。パスワードと二要素コードの両方を確認する。
  // 他のセッションは失効する。
  disableTotp: (
    userId: string,
    password: string,
    code: string,
    currentToken?: string,
  ) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find((item) => item.id === userId);
      if (!user || !(await passwordMatches(user, password)))
        throw new Error("INVALID_CREDENTIALS");
      if (!user.totp) throw new Error("TOTP_NOT_ENABLED");
      if (!consumeTotpCode(user, code)) throw new Error("INVALID_TOTP_CODE");
      delete user.totp;
      delete user.pendingTotp;
      const revokedSessions = revokeOtherSessionsOf(
        data,
        userId,
        currentToken,
      );
      await writeData(data);
      return { revokedSessions };
    }),
  // 🛟 リカバリーコードの再発行。古いコードはすべて無効になる。
  regenerateRecoveryCodes: (
    userId: string,
    password: string,
    code: string,
  ) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find((item) => item.id === userId);
      if (!user || !(await passwordMatches(user, password)))
        throw new Error("INVALID_CREDENTIALS");
      if (!user.totp) throw new Error("TOTP_NOT_ENABLED");
      if (!consumeTotpCode(user, code)) throw new Error("INVALID_TOTP_CODE");
      const recoveryCodes = issueRecoveryCodes(user);
      await writeData(data);
      return { recoveryCodes };
    }),
  logout: (token?: string) =>
    serialized(async () => {
      if (!token) return;
      const data = await readData();
      data.sessions = data.sessions.filter(
        (session) => session.tokenHash !== hashOf(token),
      );
      await writeData(data);
    }),
  members: async (workspaceId: string) =>
    (await readData()).users
      .filter((user) => user.workspaceId === workspaceId)
      .map(publicUser),
  workspace: async (workspaceId: string) =>
    (await readData()).workspaces.find((item) => item.id === workspaceId) ||
    null,
  // 💾 バックアップ復元でワークスペース名だけを反映する。
  // メンバー・パスワード・セッション・API キーは復元対象にしない。
  renameWorkspace: (workspaceId: string, name: string) =>
    serialized(async () => {
      const data = await readData();
      const workspace = data.workspaces.find(
        (item) => item.id === workspaceId,
      );
      if (!workspace || workspace.name === name) return false;
      workspace.name = name;
      await writeData(data);
      return true;
    }),
  listInvitations: async (workspaceId: string) => {
    const now = Date.now();
    return ((await readData()).invitations || [])
      .filter((item) => item.workspaceId === workspaceId)
      .map((item) => publicInvitation(item, now));
  },
  invite: (
    workspaceId: string,
    email: string,
    name: string,
    role: Exclude<Role, "owner">,
  ) =>
    serialized(async () => {
      const data = await readData();
      const normalized = email.trim().toLowerCase();
      if (data.users.some((user) => user.email === normalized))
        throw new Error("EMAIL_ALREADY_REGISTERED");
      const token = newToken();
      const now = new Date().toISOString();
      const invitation: Invitation = {
        tokenHash: hashOf(token),
        workspaceId,
        email: normalized,
        name: name.trim(),
        role,
        createdAt: now,
        expiresAt: new Date(Date.now() + INVITE_TTL_MS).toISOString(),
      };
      data.invitations = [
        ...(data.invitations || []).filter(
          (item) => new Date(item.expiresAt).getTime() > Date.now(),
        ),
        invitation,
      ];
      await writeData(data);
      return {
        email: invitation.email,
        name: invitation.name,
        role: invitation.role,
        expiresAt: invitation.expiresAt,
        token,
      };
    }),
  acceptInvite: (
    token: string,
    password: string,
    userAgent?: string,
    source = "unknown",
  ) =>
    serialized(async () => {
      const data = await readData();
      const invitations = data.invitations || [];
      const index = invitations.findIndex(
        (item) =>
          item.tokenHash === hashOf(token) &&
          new Date(item.expiresAt).getTime() > Date.now(),
      );
      if (index < 0) throw new Error("INVITATION_NOT_FOUND");
      const invitation = invitations[index];
      if (data.users.some((user) => user.email === invitation.email))
        throw new Error("EMAIL_ALREADY_REGISTERED");
      const user = await buildUser(
        invitation.email,
        invitation.name,
        invitation.role,
        invitation.workspaceId,
        password,
      );
      data.users.push(user);
      // 🔓 招待受諾直後のログインも、未登録時のロックで妨げない。
      const keyHash = hashOf(
        `${invitation.email}\0${source || "unknown"}`,
      );
      data.loginAttempts = (data.loginAttempts || []).filter(
        (attempt) => attempt.keyHash !== keyHash,
      );
      data.invitations = invitations.filter(
        (_, itemIndex) => itemIndex !== index,
      );
      const session = addSession(data, user, userAgent);
      await writeData(data);
      return { user: publicUser(user), token: session };
    }),
  updateRole: (
    workspaceId: string,
    userId: string,
    role: Exclude<Role, "owner">,
  ) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find(
        (item) => item.id === userId && item.workspaceId === workspaceId,
      );
      if (!user) return null;
      // 🔐 owner の降格は拒否する。owner が消えると招待・API キー・
      // 削除などの管理操作が誰にもできなくなる。
      if (user.role === "owner") throw new Error("OWNER_ROLE_CANNOT_CHANGE");
      user.role = role;
      await writeData(data);
      return publicUser(user);
    }),
  remove: (workspaceId: string, userId: string) =>
    serialized(async () => {
      const data = await readData();
      const user = data.users.find(
        (item) => item.id === userId && item.workspaceId === workspaceId,
      );
      if (!user || user.role === "owner") return false;
      data.users = data.users.filter((item) => item.id !== userId);
      data.sessions = data.sessions.filter(
        (session) => session.userId !== userId,
      );
      data.loginAttempts = (data.loginAttempts || []).filter(
        (attempt) => attempt.userId !== userId,
      );
      await writeData(data);
      return true;
    }),
  createApiKey: (
    workspaceId: string,
    name: string,
    scopes?: readonly ApiKeyScope[],
    rateLimitPerMinute?: number,
  ) =>
    serialized(async () => {
      const data = await readData();
      const raw = `mj_${newToken()}`;
      const key: ApiKey = {
        id: randomUUID(),
        workspaceId,
        name: name.trim(),
        prefix: raw.slice(0, 12),
        keyHash: hashOf(raw),
        scopes: normalizeApiKeyScopes(scopes),
        ...(rateLimitPerMinute === undefined
          ? {}
          : { rateLimitPerMinute }),
        createdAt: new Date().toISOString(),
      };
      data.apiKeys = [...(data.apiKeys || []), key];
      await writeData(data);
      return { key: publicApiKey(key), token: raw };
    }),
  listApiKeys: async (workspaceId: string) =>
    (await readData()).apiKeys
      ?.filter((key) => key.workspaceId === workspaceId)
      .map(publicApiKey) || [],
  revokeApiKey: (workspaceId: string, id: string) =>
    serialized(async () => {
      const data = await readData();
      const key = (data.apiKeys || []).find(
        (item) =>
          item.id === id && item.workspaceId === workspaceId && !item.revokedAt,
      );
      if (!key) return null;
      key.revokedAt = new Date().toISOString();
      await writeData(data);
      return publicApiKey(key);
    }),
  principalFromApiKey: async (token?: string) => {
    if (!token?.startsWith("mj_")) return null;
    const data = await readData();
    const key = (data.apiKeys || []).find(
      (item) => item.keyHash === hashOf(token) && !item.revokedAt,
    );
    if (!key) return null;
    const user = data.users.find(
      (item) => item.workspaceId === key.workspaceId,
    );
    if (!user) return null;
    // 💾 lastUsedAt の更新は 1 時間以上古い場合だけにする。
    // 毎リクエスト auth.json を全書き換えしないよう抑え、更新時は
    // 最新データを読み直してから直列化して書き込む。
    if (
      !key.lastUsedAt ||
      Date.now() - new Date(key.lastUsedAt).getTime() > 60 * 60 * 1000
    ) {
      void serialized(async () => {
        const fresh = await readData();
        const freshKey = (fresh.apiKeys || []).find(
          (item) => item.id === key.id && !item.revokedAt,
        );
        if (!freshKey) return;
        freshKey.lastUsedAt = new Date().toISOString();
        await writeData(fresh);
      }).catch(() => undefined);
    }
    return {
      user: publicUser(user),
      apiKey: {
        id: key.id,
        name: key.name,
        prefix: key.prefix,
        scopes: storedApiKeyScopes(key),
        rateLimitPerMinute: storedApiKeyRateLimit(key),
      },
    };
  },
  userFromApiKey: async (token?: string) =>
    (await auth.principalFromApiKey(token))?.user || null,
};
