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
  API_KEY_SCOPES,
  type ApiKeyScope,
} from "../shared/validation";

export type { ApiKeyScope };

const scrypt = promisify(nodeScrypt);
const filePath =
  process.env.AUTH_FILE || path.resolve(process.cwd(), "data/auth.json");
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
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
type StoredUser = User & { passwordHash: string; salt: string };
type Session = { tokenHash: string; userId: string; expiresAt: string };
type Invitation = {
  tokenHash: string;
  workspaceId: string;
  email: string;
  name: string;
  role: Exclude<Role, "owner">;
  createdAt: string;
  expiresAt: string;
};
type ApiKey = {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  keyHash: string;
  // 🔑 スコープ導入前の既存キーは未記録で、従来どおり全権として扱う。
  scopes?: ApiKeyScope[];
  createdAt: string;
  lastUsedAt?: string;
  revokedAt?: string;
};
type AuthData = {
  users: StoredUser[];
  sessions: Session[];
  workspaces: Array<{ id: string; name: string; createdAt: string }>;
  invitations?: Invitation[];
  apiKeys?: ApiKey[];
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
  const { passwordHash: _hash, salt: _salt, ...safe } = user;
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
function publicApiKey(key: ApiKey) {
  const { keyHash: _hash, ...safe } = key;
  return { ...safe, scopes: storedApiKeyScopes(key) };
}
// 🕐 セッション発行時に期限切れを掃除し、ファイルの肥大化を防ぐ。
function addSession(data: AuthData, user: StoredUser) {
  const token = newToken();
  data.sessions = data.sessions.filter(
    (session) => new Date(session.expiresAt).getTime() > Date.now(),
  );
  data.sessions.push({
    tokenHash: hashOf(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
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

export const auth = {
  register: (email: string, password: string, name: string) =>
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
      data.workspaces.push({
        id: user.workspaceId,
        name: `${user.name} workspace`,
        createdAt: user.createdAt,
      });
      const token = addSession(data, user);
      await writeData(data);
      return { user: publicUser(user), token };
    }),
  login: (email: string, password: string) =>
    serialized(async () => {
      const data = await readData();
      // 🔐 未登録のメールでもダミー salt でハッシュ計算し、応答時間から
      // 登録有無を推測させない。保存済みハッシュの長さが壊れていても
      // timingSafeEqual の例外で 500 にしないよう長さを確認する。
      const user = data.users.find(
        (item) => item.email === email.trim().toLowerCase(),
      );
      const expected = user
        ? Buffer.from(user.passwordHash, "hex")
        : Buffer.alloc(64);
      const actual = Buffer.from(
        await hashPassword(password, user?.salt || "0".repeat(32)),
        "hex",
      );
      const matches =
        expected.length === actual.length && timingSafeEqual(expected, actual);
      if (!user || !matches) throw new Error("INVALID_CREDENTIALS");
      const token = addSession(data, user);
      await writeData(data);
      return { user: publicUser(user), token };
    }),
  userFromToken: async (token?: string) => {
    if (!token) return null;
    const data = await readData();
    const session = data.sessions.find(
      (item) =>
        item.tokenHash === hashOf(token) &&
        new Date(item.expiresAt).getTime() > Date.now(),
    );
    const user =
      session && data.users.find((item) => item.id === session.userId);
    return user ? publicUser(user) : null;
  },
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
  acceptInvite: (token: string, password: string) =>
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
      data.invitations = invitations.filter(
        (_, itemIndex) => itemIndex !== index,
      );
      const session = addSession(data, user);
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
      await writeData(data);
      return true;
    }),
  createApiKey: (
    workspaceId: string,
    name: string,
    scopes?: readonly ApiKeyScope[],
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
      },
    };
  },
  userFromApiKey: async (token?: string) =>
    (await auth.principalFromApiKey(token))?.user || null,
};
