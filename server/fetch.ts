// 🌐 外部データ取得（knowledge.fetch の実体）
// SSRF 対策を既定で有効にする。許可ドメイン
// （MOJULE_FETCH_ALLOWED_HOSTS）を明示した場合だけ取得でき、
// 未設定ならモジュールはエラーになる（安全側の既定値）。
// http/https のみ、認証情報入り URL は拒否、プライベート・
// ループバック・予約アドレス宛ては拒否し、リダイレクト先も
// 毎回同じ検証を通す。DNS 解決結果を検証したうえで接続先を
// そのアドレスに固定し、解決と接続の間で宛先がすり替わる
// DNS リバインディングを防ぐ。

import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";

// 📌 許可ドメイン一覧。`example.com` は完全一致、`*.example.com` は
// サブドメインのみ（apex は含まない）に一致する。
const allowedHosts = (process.env.MOJULE_FETCH_ALLOWED_HOSTS || "")
  .split(",")
  .map((host) => host.trim().toLowerCase().replace(/\.$/, ""))
  .filter(Boolean);

// ⚠️ プライベートアドレスと非標準ポートの許可は開発・テスト専用。
// 本番で有効化すると SSRF 対策が大きく弱まるため、既定は無効。
const allowPrivate = process.env.MOJULE_FETCH_ALLOW_PRIVATE === "true";

function boundedEnv(name: string, fallback: number, min: number, max: number) {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  return value;
}

const maxBytes = boundedEnv(
  "MOJULE_FETCH_MAX_BYTES",
  256 * 1024,
  1024,
  1024 * 1024,
);
const timeoutMs = boundedEnv("MOJULE_FETCH_TIMEOUT_MS", 10_000, 1000, 30_000);
const maxRedirects = 3;

// 💚 ヘルスチェック表示用。許可ドメインの一覧自体は出さず件数だけ返す。
export const fetchEnabled = allowedHosts.length > 0;
export const fetchAllowedHostCount = allowedHosts.length;

export type FetchResult = {
  text: string;
  // 🔗 取得元（クエリと認証情報を除いた URL）。履歴に残しても秘密が漏れない。
  source: string;
  status: number;
};

// 🔎 レシピ検証時の静的チェック。許可ドメインや宛先アドレスなど
// 環境依存の判定は実行時（fetchExternalText）が正とする。
export function validateFetchUrl(value: unknown): string[] {
  if (typeof value !== "string" || value.trim() === "")
    return ["fetch url is required"];
  if (value.length > 2048) return ["fetch url is too long"];
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return ["fetch url must be a valid URL"];
  }
  const issues: string[] = [];
  if (!["http:", "https:"].includes(parsed.protocol))
    issues.push("fetch url must use http or https");
  if (parsed.username || parsed.password)
    issues.push("fetch url must not contain credentials");
  return issues;
}

function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return allowedHosts.some((pattern) =>
    pattern.startsWith("*.")
      ? host.endsWith(pattern.slice(1)) && host !== pattern.slice(2)
      : host === pattern,
  );
}

// 🛡️ IPv4 の非公開範囲（プライベート・ループバック・リンクローカル・
// CGNAT・ドキュメント用・マルチキャスト・予約済み）。
const blockedIpv4: Array<[number, number]> = [
  [0x00000000, 8],
  [0x0a000000, 8],
  [0x64400000, 10],
  [0x7f000000, 8],
  [0xa9fe0000, 16],
  [0xac100000, 12],
  [0xc0000000, 24],
  [0xc0000200, 24],
  [0xc0586300, 24],
  [0xc0a80000, 16],
  [0xc6120000, 15],
  [0xc6336400, 24],
  [0xcb007100, 24],
  [0xe0000000, 4],
  [0xf0000000, 4],
];

function isPublicIpv4(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => !(part >= 0 && part <= 255)))
    return false;
  const value =
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
  return !blockedIpv4.some(([base, bits]) => {
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0;
    return (value & mask) === (base & mask);
  });
}

// 🛡️ IPv6 を 16 バイトへ展開する。展開できない表記は非公開として扱う。
function expandIpv6(address: string): number[] | null {
  const zoneIndex = address.indexOf("%");
  const bare = zoneIndex >= 0 ? address.slice(0, zoneIndex) : address;
  const halves = bare.split("::");
  if (halves.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (side === "") return [];
    const bytes: number[] = [];
    for (const group of side.split(":")) {
      if (group.includes(".")) {
        const parts = group.split(".").map(Number);
        if (
          parts.length !== 4 ||
          parts.some((part) => !(part >= 0 && part <= 255))
        )
          return null;
        bytes.push(parts[0], parts[1], parts[2], parts[3]);
      } else {
        const value = Number.parseInt(group, 16);
        if (!/^[0-9a-fA-F]{1,4}$/.test(group) || Number.isNaN(value))
          return null;
        bytes.push(value >> 8, value & 0xff);
      }
    }
    return bytes;
  };
  const head = parseSide(halves[0]);
  const tail = halves.length === 2 ? parseSide(halves[1]) : [];
  if (!head || !tail) return null;
  if (halves.length === 1) return head.length === 16 ? head : null;
  if (head.length + tail.length > 15) return null;
  return [
    ...head,
    ...new Array<number>(16 - head.length - tail.length).fill(0),
    ...tail,
  ];
}

function isPublicIpv6(address: string): boolean {
  const bytes = expandIpv6(address);
  if (!bytes) return false;
  // 💡 IPv4 射影アドレス（::ffff:a.b.c.d）は埋め込まれた IPv4 で判定する。
  if (
    bytes.slice(0, 10).every((byte) => byte === 0) &&
    bytes[10] === 0xff &&
    bytes[11] === 0xff
  )
    return isPublicIpv4(bytes.slice(12).join("."));
  const first = bytes[0];
  const second = bytes[1];
  if (bytes.every((byte) => byte === 0)) return false; // :: 未指定
  if (bytes.slice(0, 15).every((byte) => byte === 0) && bytes[15] === 1)
    return false; // ::1 ループバック
  if (first === 0x01 && second === 0x00) return false; // 100::/64 破棄用
  if (first === 0x20 && second === 0x01 && bytes[2] === 0x0d && bytes[3] === 0xb8)
    return false; // 2001:db8::/32 ドキュメント用
  if (first === 0x20 && second === 0x02) return false; // 2002::/16 6to4
  if ((first & 0xfe) === 0xfc) return false; // fc00::/7 ユニークローカル
  if (first === 0xfe && (second & 0xc0) === 0x80) return false; // fe80::/10
  if (first === 0xfe && (second & 0xc0) === 0xc0) return false; // fec0::/10
  if (first === 0xff) return false; // ff00::/8 マルチキャスト
  return true;
}

function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isPublicIpv4(address);
  if (family === 6) return isPublicIpv6(address);
  return false;
}

export type ResolvedAddress = { address: string; family: number };

// 🔎 ホスト名を解決し、全アドレスが公開範囲であることを確認する。
// 1 つでも非公開が混ざれば拒否する（混在応答でのすり替え防止）。
// 実行失敗通知（server/notify.ts）も同じ検証を共用する。
export async function resolvePublicAddresses(
  hostname: string,
  options: { allowPrivate?: boolean; subject?: string } = {},
): Promise<ResolvedAddress[]> {
  const subject = options.subject || "外部データの取得先";
  const literal = isIP(hostname);
  const addresses: ResolvedAddress[] = literal
    ? [{ address: hostname, family: literal }]
    : await lookup(hostname, { all: true, verbatim: true }).catch(() => {
        throw new Error(`${subject}を解決できませんでした`);
      });
  if (addresses.length === 0)
    throw new Error(`${subject}を解決できませんでした`);
  if (
    !(options.allowPrivate ?? allowPrivate) &&
    addresses.some((entry) => !isPublicAddress(entry.address))
  )
    throw new Error(`${subject}が許可されていないアドレスです`);
  return addresses;
}

// 📄 テキストとして受け付ける Content-Type。バイナリは後段へ流さない。
function isTextContentType(contentType: string): boolean {
  const type = contentType.split(";")[0].trim().toLowerCase();
  return (
    type.startsWith("text/") ||
    type === "application/json" ||
    type === "application/xml" ||
    type.endsWith("+json") ||
    type.endsWith("+xml")
  );
}

function decodeBody(body: Buffer, contentType: string): string {
  const charset = /charset=([^;\s]+)/i.exec(contentType)?.[1];
  if (charset) {
    try {
      return new TextDecoder(charset).decode(body);
    } catch {
      // 💡 未知の charset は UTF-8 として読む。
    }
  }
  return body.toString("utf8");
}

type HopResult =
  | { kind: "redirect"; location: string }
  | { kind: "done"; result: FetchResult };

// 📥 1 回分の GET。接続先は検証済みアドレスに固定し、
// Host ヘッダーと TLS の SNI / 証明書検証は元のホスト名で行う。
async function fetchHop(
  url: URL,
  addresses: ResolvedAddress[],
  signal?: AbortSignal,
): Promise<HopResult> {
  const isHttps = url.protocol === "https:";
  const transport = isHttps ? https : http;
  return new Promise<HopResult>((resolve, reject) => {
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port ? Number(url.port) : isHttps ? 443 : 80,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        headers: {
          accept: "text/plain, text/html, application/json;q=0.9, */*;q=0.1",
          "user-agent": "mojuleagent knowledge.fetch",
        },
        // 🔒 検証済みアドレスだけを返し、再解決によるすり替えを防ぐ。
        lookup: (_hostname, options, callback) => {
          if (options.all) callback(null, addresses);
          else callback(null, addresses[0].address, addresses[0].family);
        },
        servername: isHttps && !isIP(url.hostname) ? url.hostname : undefined,
        signal: signal
          ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
          : AbortSignal.timeout(timeoutMs),
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if ([301, 302, 303, 307, 308].includes(status)) {
          const location = response.headers.location;
          response.resume();
          if (!location) {
            reject(new Error("外部データの取得に失敗しました（リダイレクト先なし）"));
            return;
          }
          resolve({ kind: "redirect", location });
          return;
        }
        if (status < 200 || status >= 300) {
          response.resume();
          reject(
            new Error(`外部データの取得に失敗しました（HTTP ${status}）`),
          );
          return;
        }
        const contentType = response.headers["content-type"] || "";
        if (!isTextContentType(contentType)) {
          response.resume();
          reject(new Error("外部データがテキスト形式ではありません"));
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        response.on("data", (chunk: Buffer) => {
          total += chunk.length;
          if (total > maxBytes) {
            request.destroy();
            reject(
              new Error(
                `外部データが大きすぎます（上限 ${maxBytes} バイト）`,
              ),
            );
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({
            kind: "done",
            result: {
              text: decodeBody(Buffer.concat(chunks), contentType),
              source: `${url.origin}${url.pathname}`,
              status,
            },
          });
        });
        response.on("error", () =>
          reject(new Error("外部データの取得に失敗しました")),
        );
      },
    );
    request.on("error", (error) => {
      // 💡 呼び出し側のキャンセルはそのまま伝播し、失敗として記録させない。
      if (signal?.aborted) reject(error);
      else reject(new Error("外部データの取得に失敗しました"));
    });
    request.end();
  });
}

// 📌 外部テキスト取得の入口。リダイレクトのたびに許可ドメインと
// 宛先アドレスを検証し直す。エラー文に URL のクエリや認証情報は含めない。
export async function fetchExternalText(
  rawUrl: string,
  signal?: AbortSignal,
): Promise<FetchResult> {
  if (!fetchEnabled)
    throw new Error(
      "外部データ取得は無効です（MOJULE_FETCH_ALLOWED_HOSTS が未設定）",
    );
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("外部データの URL が不正です");
  }
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    if (!["http:", "https:"].includes(url.protocol))
      throw new Error("外部データの URL は http/https のみ使えます");
    if (url.username || url.password)
      throw new Error("外部データの URL に認証情報は含められません");
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    if (!isAllowedHost(hostname))
      throw new Error("外部データの取得先ドメインが許可されていません");
    // 🔒 標準ポート以外は、開発・テスト用の明示許可がある場合だけ通す。
    const defaultPort = url.protocol === "https:" ? "443" : "80";
    if (url.port && url.port !== defaultPort && !allowPrivate)
      throw new Error("外部データの取得先ポートが許可されていません");
    const addresses = await resolvePublicAddresses(hostname);
    const outcome = await fetchHop(url, addresses, signal);
    if (outcome.kind === "done") return outcome.result;
    if (hop === maxRedirects)
      throw new Error("外部データのリダイレクトが多すぎます");
    try {
      url = new URL(outcome.location, url);
    } catch {
      throw new Error("外部データのリダイレクト先が不正です");
    }
  }
  throw new Error("外部データのリダイレクトが多すぎます");
}
