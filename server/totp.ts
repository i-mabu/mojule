// 🔐 二要素認証（TOTP、RFC 6238）
// 認証アプリと共有する秘密鍵から 30 秒ごとに変わる 6 桁コードを
// 検証する。秘密鍵は設定開始時に一度だけ表示し、応答・ログ・
// バックアップには含めない（保存は auth.json 内のみ）。

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_DIGITS = 6;

// 🔤 Base32（RFC 4648、パディングなし）への変換。
// 認証アプリへ手入力できる形にする。
export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function base32Decode(text: string): Buffer | null {
  const normalized = text.toUpperCase().replace(/[\s=-]/g, "");
  if (!normalized || /[^A-Z2-7]/.test(normalized)) return null;
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of normalized) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

// 🔑 秘密鍵は 160 ビット（RFC 4226 推奨以上）を生成する。
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

// 🔢 指定カウンタのコードを計算する（HOTP、RFC 4226）。
export function totpCodeAt(secret: string, counter: number): string | null {
  const key = base32Decode(secret);
  if (!key || key.length === 0) return null;
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", key).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

// ✅ コードを検証し、一致したカウンタを返す（不一致は null）。
// 時計のずれを許すため前後 1 期間まで受け付け、lastUsedCounter
// 以前のコードは再送として拒否する。
export function verifyTotpCode(
  secret: string,
  code: string,
  lastUsedCounter?: number,
  nowMs = Date.now(),
): number | null {
  const normalized = code.replace(/[\s-]/g, "");
  if (!/^\d{6}$/.test(normalized)) return null;
  const current = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
  for (const counter of [current - 1, current, current + 1]) {
    if (counter < 0) continue;
    if (lastUsedCounter !== undefined && counter <= lastUsedCounter) continue;
    const expected = totpCodeAt(secret, counter);
    if (!expected) return null;
    if (
      timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))
    )
      return counter;
  }
  return null;
}

// 📱 認証アプリ登録用の otpauth URI。秘密鍵を含むため、
// 設定開始時の応答以外には出さない。
export function totpUri(secret: string, account: string): string {
  const label = encodeURIComponent(`mojuleagent:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer: "mojuleagent",
    algorithm: "SHA1",
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

// 🛟 リカバリーコード。認証アプリを失ったときの締め出し防止で、
// 1 回使うと無効になる。保存は呼び出し側でハッシュ化する。
export const RECOVERY_CODE_COUNT = 10;
export function generateRecoveryCodes(): string[] {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () => {
    const raw = base32Encode(randomBytes(10)).slice(0, 16);
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
  });
}
export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[\s-]/g, "");
}
