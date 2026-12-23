// 📧 招待メール配信テスト
// モック SMTP サーバーを立て、実送信なしで配信経路を検証する。
// 本番相当（NODE_ENV=production）で、トークンがレスポンスに出ず
// メール本文にだけ入ること、送信失敗でも招待が成立することを固定する。

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");

// 📨 最小限のモック SMTP。受信した DATA 本文を保持する。
function startMockSmtp() {
  const received = { commands: [], data: "" };
  const server = net.createServer((socket) => {
    socket.setEncoding("utf8");
    socket.write("220 mock.example ESMTP\r\n");
    let buffer = "";
    let inData = false;
    socket.on("data", (chunk) => {
      buffer += chunk;
      let index = buffer.indexOf("\r\n");
      while (index >= 0) {
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 2);
        if (inData) {
          if (line === ".") {
            inData = false;
            socket.write("250 OK queued\r\n");
          } else received.data += `${line}\r\n`;
        } else {
          received.commands.push(line);
          if (line.startsWith("EHLO")) socket.write("250 mock.example\r\n");
          else if (line.startsWith("MAIL FROM")) socket.write("250 OK\r\n");
          else if (line.startsWith("RCPT TO")) socket.write("250 OK\r\n");
          else if (line === "DATA") {
            inData = true;
            socket.write("354 End data with <CR><LF>.<CR><LF>\r\n");
          } else if (line === "QUIT") {
            socket.write("221 Bye\r\n");
            socket.end();
          } else socket.write("502 Not implemented\r\n");
        }
        index = buffer.indexOf("\r\n");
      }
    });
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () =>
      resolve({ server, received, port: server.address().port }),
    ),
  );
}

async function startApp(port, env) {
  const dataDir = mkdtempSync(path.join(tmpdir(), "mojule-mail-data-"));
  const child = spawn(process.execPath, [tsxCli, "server/index.ts"], {
    cwd: root,
    detached: process.platform !== "win32",
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      MOJULE_LLM_ENABLED: "false",
      RECIPES_FILE: path.join(dataDir, "recipes.json"),
      RUN_HISTORY_FILE: path.join(dataDir, "runs.json"),
      JOB_HISTORY_FILE: path.join(dataDir, "jobs.json"),
      AUTH_FILE: path.join(dataDir, "auth.json"),
      ...env,
    },
  });
  const base = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) return { child, base, health: await response.json() };
    } catch {
      // 🌐 ⏳ 起動途中は接続できないのが正常。
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("サーバーが起動しませんでした");
}

function stopApp(child) {
  try {
    if (process.platform === "win32") child.kill("SIGKILL");
    else process.kill(-child.pid, "SIGKILL");
  } catch {
    // 🧹 既に終了している場合は何もしない。
  }
}

async function inviteFlow(base, ownerEmail) {
  const register = await fetch(`${base}/api/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      email: ownerEmail,
      password: "mail-test-password",
      name: "Mail Owner",
    }),
  });
  assert.equal(register.status, 201);
  const cookie = register.headers.getSetCookie()[0].split(";")[0];
  const response = await fetch(`${base}/api/workspace/invitations`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie },
    body: JSON.stringify({
      email: "invited-by-mail@example.com",
      name: "Invited By Mail",
      role: "viewer",
    }),
  });
  return { status: response.status, body: await response.json() };
}

describe("invitation mail", () => {
  it("SMTP 設定時は招待メールを送り、本番レスポンスにトークンを含めない", async () => {
    const mock = await startMockSmtp();
    const app = await startApp(3211, {
      MOJULE_MAIL_ENABLED: "true",
      MOJULE_MAIL_FROM: "no-reply@example.com",
      MOJULE_MAIL_SMTP_HOST: "127.0.0.1",
      MOJULE_MAIL_SMTP_PORT: String(mock.port),
      MOJULE_MAIL_SMTP_STARTTLS: "false",
      MOJULE_APP_URL: "https://mojule.example.com",
    });
    try {
      assert.equal(app.health.mail, "enabled");
      const { status, body } = await inviteFlow(
        app.base,
        "mail-owner@example.com",
      );
      assert.equal(status, 201);
      assert.equal(body.mail.status, "sent");
      assert.equal(body.invitation.token, undefined);
      assert.ok(
        mock.received.commands.some((line) =>
          line.startsWith("MAIL FROM:<no-reply@example.com>"),
        ),
      );
      assert.ok(
        mock.received.commands.some((line) =>
          line.startsWith("RCPT TO:<invited-by-mail@example.com>"),
        ),
      );
      // 📧 本文は base64。デコードして招待リンクとトークンの存在を確認する。
      const encoded = mock.received.data.split("\r\n\r\n")[1] || "";
      const text = Buffer.from(encoded.replace(/\r\n/g, ""), "base64").toString(
        "utf8",
      );
      assert.ok(text.includes("https://mojule.example.com/?invite="));
      assert.ok(text.includes("招待トークン:"));
    } finally {
      stopApp(app.child);
      mock.server.close();
    }
  });

  it("送信に失敗しても招待は成立し、状態が failed になる", async () => {
    const app = await startApp(3212, {
      MOJULE_MAIL_ENABLED: "true",
      MOJULE_MAIL_FROM: "no-reply@example.com",
      MOJULE_MAIL_SMTP_HOST: "127.0.0.1",
      // 🔌 誰も待ち受けていないポートで接続失敗を起こす。
      MOJULE_MAIL_SMTP_PORT: "9",
      MOJULE_MAIL_SMTP_STARTTLS: "false",
    });
    try {
      const { status, body } = await inviteFlow(
        app.base,
        "mail-fail-owner@example.com",
      );
      assert.equal(status, 201);
      assert.equal(body.mail.status, "failed");
      assert.equal(body.invitation.token, undefined);
    } finally {
      stopApp(app.child);
    }
  });
});
