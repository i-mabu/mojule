// 🔔 実行完了通知のテスト
// 既定無効・許可制・画面を離れている場合だけ通知することと、
// Service Worker 経由を優先する表示、画面への組み込みを固定する。

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { transformSync } from "esbuild";
import { readAppSource, readI18nSource } from "./read-source.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const app = readAppSource(root);
const i18n = readI18nSource(root);
const sw = read("client/public/sw.js");
const source = read("client/src/notifications.ts");
const compiled = transformSync(source, {
  loader: "ts",
  format: "esm",
}).code;
const {
  currentNotificationPermission,
  notificationStorageKey,
  parseNotificationEnabled,
  requestNotificationPermission,
  shouldNotifyRun,
  showRunNotification,
} = await import(
  `data:text/javascript;base64,${Buffer.from(compiled).toString("base64")}`
);

describe("browser notifications", () => {
  it("既定は無効で、明示的に保存された有効だけを有効とする", () => {
    assert.equal(notificationStorageKey, "mojule.notifications");
    assert.equal(parseNotificationEnabled(null), false);
    assert.equal(parseNotificationEnabled("false"), false);
    assert.equal(parseNotificationEnabled("true"), true);
    assert.match(app, /initialNotificationEnabled\(\) &&/);
    assert.match(app, /currentNotificationPermission\(\) === "granted"/);
  });

  it("許可は有効化操作でだけ求め、未対応・拒否を例外にしない", async () => {
    assert.equal(currentNotificationPermission(undefined), "unsupported");
    assert.equal(await requestNotificationPermission(undefined), "unsupported");

    let requests = 0;
    const api = {
      permission: "default",
      async requestPermission() {
        requests += 1;
        this.permission = "granted";
        return this.permission;
      },
    };
    assert.equal(await requestNotificationPermission(api), "granted");
    assert.equal(await requestNotificationPermission(api), "granted");
    assert.equal(requests, 1);

    const denied = {
      permission: "denied",
      async requestPermission() {
        throw new Error("must not be called");
      },
    };
    assert.equal(await requestNotificationPermission(denied), "denied");
    assert.match(app, /requestNotificationPermission\(\)/);
    assert.match(app, /完了通知を有効化/);
    assert.match(app, /完了通知がブロックされています/);
    assert.match(app, /完了通知は未対応/);
  });

  it("有効かつ許可済みで、画面を離れている場合だけ通知する", () => {
    const base = {
      enabled: true,
      permission: "granted",
      visibilityState: "hidden",
      hasFocus: false,
    };
    assert.equal(shouldNotifyRun(base), true);
    assert.equal(
      shouldNotifyRun({ ...base, visibilityState: "visible", hasFocus: false }),
      true,
    );
    assert.equal(
      shouldNotifyRun({ ...base, visibilityState: "visible", hasFocus: true }),
      false,
    );
    assert.equal(shouldNotifyRun({ ...base, enabled: false }), false);
    assert.equal(shouldNotifyRun({ ...base, permission: "default" }), false);
    assert.equal(shouldNotifyRun({ ...base, permission: "denied" }), false);
    assert.equal(
      shouldNotifyRun({ ...base, permission: "unsupported" }),
      false,
    );
  });

  it("Service Worker 経由を優先し、結果本文は通知へ入れない", async () => {
    const shown = [];
    const registration = {
      async showNotification(title, options) {
        shown.push([title, options]);
      },
    };
    assert.equal(
      await showRunNotification(
        {
          title: "mojuleagent",
          body: "レシピの実行が完了しました",
          tag: "mojule-run-1",
        },
        { registration },
      ),
      true,
    );
    assert.equal(shown[0][0], "mojuleagent");
    assert.equal(shown[0][1].body, "レシピの実行が完了しました");
    assert.equal(shown[0][1].tag, "mojule-run-1");
    assert.equal(shown[0][1].icon, "/icons/icon-192.png");
    assert.deepEqual(shown[0][1].data, { url: "/" });
    assert.match(sw, /addEventListener\("notificationclick"/);
    assert.match(sw, /existing\.focus\(\)/);
    assert.match(sw, /openWindow\(target\)/);
  });

  it("Service Worker で出せない場合は通常通知へ落とし、失敗しても続ける", async () => {
    const shown = [];
    class FakeNotification {
      static permission = "granted";
      constructor(title, options) {
        shown.push([title, options]);
      }
      close() {}
    }
    const registration = {
      async showNotification() {
        throw new Error("unavailable");
      },
    };
    assert.equal(
      await showRunNotification(
        { title: "mojuleagent", body: "done", tag: "mojule-run" },
        { registration, api: FakeNotification },
      ),
      true,
    );
    assert.equal(shown.length, 1);

    class DeniedNotification {
      static permission = "denied";
    }
    assert.equal(
      await showRunNotification(
        { title: "mojuleagent", body: "done", tag: "mojule-run" },
        { registration, api: DeniedNotification },
      ),
      false,
    );
  });

  it("同期実行とジョブの完了・失敗・キャンセルへ組み込む", () => {
    assert.match(app, /notifyRun\("completed", data\.runId\)/);
    assert.match(app, /notifyRun\("failed"\)/);
    assert.match(app, /function notifyJob\(current: JobView\)/);
    assert.match(app, /current\.status !== "cancelled"/);
    assert.match(app, /notifiedJobIdsRef/);
    assert.equal((app.match(/notifyJob\(current\);/g) || []).length, 2);
    assert.match(i18n, /Enable completion notifications/);
    assert.match(i18n, /Recipe run completed/);
    assert.match(i18n, /Recipe run cancelled/);
  });
});
