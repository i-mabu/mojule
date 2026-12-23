// 📧 招待メール配信アダプター
// SMTP への接続は明示的なオプトイン（MOJULE_MAIL_ENABLED=true）に限る。
// 既定は無効で、外部へは何も送信しない。新規依存を増やさないため、
// Node 標準の net / tls で最小限の SMTP クライアントを実装する。
// 招待トークンはメール本文にだけ入れ、ログやレスポンスへは出さない。

import "dotenv/config";
import net from "node:net";
import tls from "node:tls";

export type MailStatus = "disabled" | "sent" | "failed";
export type InvitationMail = {
  to: string;
  name: string;
  role: string;
  expiresAt: string;
  token: string;
  workspaceName?: string;
};

const optedIn = process.env.MOJULE_MAIL_ENABLED === "true";
const from = process.env.MOJULE_MAIL_FROM || "";
const host = process.env.MOJULE_MAIL_SMTP_HOST || "";
const port = Number(process.env.MOJULE_MAIL_SMTP_PORT || 587);
const secure = process.env.MOJULE_MAIL_SMTP_SECURE === "true";
const startTls = process.env.MOJULE_MAIL_SMTP_STARTTLS !== "false";
const user = process.env.MOJULE_MAIL_SMTP_USER || "";
const password = user ? process.env.MOJULE_MAIL_SMTP_PASSWORD || "" : "";
const appUrl = (process.env.MOJULE_APP_URL || "").replace(/\/$/, "");
const TIMEOUT_MS = 10_000;

// 🔎 設定は起動時に検証し、不正な値のまま送信を試みない。
// 有効化されているのに必須項目が欠ける場合は、黙って無効化せず起動を止める
// （本番で招待が届かないまま気づけない状態を避けるため）。
if (optedIn) {
  if (!host || !from)
    throw new Error(
      "MOJULE_MAIL_SMTP_HOST and MOJULE_MAIL_FROM are required when MOJULE_MAIL_ENABLED=true",
    );
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("MOJULE_MAIL_SMTP_PORT must be an integer between 1 and 65535");
  if (/[\r\n]/.test(from) || !from.includes("@"))
    throw new Error("MOJULE_MAIL_FROM must be a single email address");
  if (appUrl) {
    const parsed = new URL(appUrl);
    if (!["http:", "https:"].includes(parsed.protocol))
      throw new Error("MOJULE_APP_URL must use http or https");
  }
}

// 📌 実際に送信できるかどうかは「オプトイン済みかつ接続先と送信元あり」で決まる。
export const mailEnabled = optedIn && Boolean(host && from);

// 🧹 ヘッダーへ入る値から改行を取り除き、ヘッダーインジェクションを防ぐ。
function headerSafe(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}
function encodeHeader(value: string) {
  return `=?UTF-8?B?${Buffer.from(headerSafe(value), "utf8").toString("base64")}?=`;
}

function buildMessage(mail: InvitationMail) {
  const inviteUrl = appUrl
    ? `${appUrl}/?invite=${encodeURIComponent(mail.token)}`
    : "";
  const lines = [
    `${headerSafe(mail.name)} さん`,
    "",
    mail.workspaceName
      ? `mojuleagent のワークスペース「${headerSafe(mail.workspaceName)}」へ招待されました。`
      : "mojuleagent のワークスペースへ招待されました。",
    `ロール: ${headerSafe(mail.role)}`,
    `有効期限: ${mail.expiresAt}`,
    "",
    ...(inviteUrl
      ? ["次のリンクから招待を受けてください。", inviteUrl, ""]
      : []),
    "招待トークン:",
    mail.token,
    "",
    "このメールに心当たりがない場合は破棄してください。",
  ];
  const body = Buffer.from(lines.join("\r\n"), "utf8").toString("base64");
  const headers = [
    `From: ${headerSafe(from)}`,
    `To: ${headerSafe(mail.to)}`,
    `Subject: ${encodeHeader("mojuleagent への招待")}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
  ];
  // 💡 本文は base64 化し、行頭ドットによる終端誤認も避ける。
  const wrapped = body.replace(/(.{76})/g, "$1\r\n");
  return `${headers.join("\r\n")}\r\n\r\n${wrapped}\r\n`;
}

// 📨 SMTP の応答を 1 件分読み取る。複数行応答（250-...）にも対応する。
class SmtpSession {
  private buffer = "";
  private waiters: Array<{
    resolve: (reply: { code: number; text: string }) => void;
    reject: (error: Error) => void;
  }> = [];
  private lines: string[] = [];

  constructor(private socket: net.Socket) {
    this.attach(socket);
  }
  private attach(socket: net.Socket) {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => {
      this.buffer += chunk;
      let index = this.buffer.indexOf("\r\n");
      while (index >= 0) {
        const line = this.buffer.slice(0, index);
        this.buffer = this.buffer.slice(index + 2);
        this.lines.push(line);
        // 💡 「250 」で終わる行が応答の最終行。「250-」は継続。
        if (/^\d{3} /.test(line) || line.length === 3) {
          const waiter = this.waiters.shift();
          const text = this.lines.join("\n");
          this.lines = [];
          waiter?.resolve({ code: Number(line.slice(0, 3)), text });
        }
        index = this.buffer.indexOf("\r\n");
      }
    });
    socket.on("error", (error) => this.fail(error));
    socket.on("close", () => this.fail(new Error("SMTP connection closed")));
  }
  private fail(error: Error) {
    for (const waiter of this.waiters.splice(0)) waiter.reject(error);
  }
  reply() {
    return new Promise<{ code: number; text: string }>((resolve, reject) =>
      this.waiters.push({ resolve, reject }),
    );
  }
  async command(line: string, expected: number[]) {
    this.socket.write(`${line}\r\n`);
    const reply = await this.reply();
    if (!expected.includes(reply.code))
      throw new Error(`SMTP command failed: ${reply.code}`);
    return reply;
  }
  // 🔐 STARTTLS 後は同じセッションで TLS ソケットへ差し替える。
  upgrade(socket: tls.TLSSocket) {
    this.socket.removeAllListeners("data");
    this.socket = socket;
    this.buffer = "";
    this.lines = [];
    this.attach(socket);
  }
  rawSocket() {
    return this.socket;
  }
  writeRaw(text: string) {
    this.socket.write(text);
  }
  close() {
    this.socket.destroy();
  }
}

function connect(): Promise<net.Socket> {
  return new Promise((resolve, reject) => {
    const socket = secure
      ? tls.connect({ host, port, servername: host })
      : net.connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("SMTP connection timed out"));
    }, TIMEOUT_MS);
    socket.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    socket.once(secure ? "secureConnect" : "connect", () => {
      clearTimeout(timer);
      socket.setTimeout(TIMEOUT_MS, () => socket.destroy());
      resolve(socket);
    });
  });
}

async function deliver(mail: InvitationMail) {
  const session = new SmtpSession(await connect());
  try {
    const greeting = await session.reply();
    if (greeting.code !== 220)
      throw new Error(`SMTP greeting failed: ${greeting.code}`);
    let ehlo = await session.command("EHLO mojuleagent", [250]);
    // 🔐 平文接続でサーバーが STARTTLS を提示したら、認証や本文の前に暗号化する。
    if (!secure && startTls && /STARTTLS/i.test(ehlo.text)) {
      await session.command("STARTTLS", [220]);
      const plain = session.rawSocket();
      const upgraded = tls.connect({ socket: plain, servername: host });
      await new Promise<void>((resolve, reject) => {
        upgraded.once("secureConnect", resolve);
        upgraded.once("error", reject);
      });
      session.upgrade(upgraded);
      ehlo = await session.command("EHLO mojuleagent", [250]);
    }
    if (user) {
      // 🔐 認証情報は base64 で送るだけにし、ログやエラーへ含めない。
      await session.command("AUTH LOGIN", [334]);
      await session.command(Buffer.from(user).toString("base64"), [334]);
      await session.command(Buffer.from(password).toString("base64"), [235]);
    }
    await session.command(`MAIL FROM:<${headerSafe(from)}>`, [250]);
    await session.command(`RCPT TO:<${headerSafe(mail.to)}>`, [250, 251]);
    await session.command("DATA", [354]);
    session.writeRaw(`${buildMessage(mail)}.\r\n`);
    const done = await session.reply();
    if (done.code !== 250) throw new Error(`SMTP DATA failed: ${done.code}`);
    await session.command("QUIT", [221]).catch(() => undefined);
  } finally {
    session.close();
  }
}

// 📌 招待メールを送る。失敗しても例外にせず状態だけを返し、招待自体は壊さない。
export async function sendInvitationMail(
  mail: InvitationMail,
): Promise<{ status: MailStatus }> {
  if (!mailEnabled) return { status: "disabled" };
  try {
    await deliver(mail);
    return { status: "sent" };
  } catch {
    // 🔐 エラー詳細には接続先や認証情報が混ざり得るため、状態だけを返す。
    return { status: "failed" };
  }
}
