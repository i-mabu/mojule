// 🌐 E2E テスト
// ヘッドレス Chrome を CDP で操作し、実際の画面でレシピ実行と
// 保存ができること、コンソールエラーや失敗リクエストが無いことを確認する。
// サーバーと Chrome の起動は scripts/run-e2e-tests.mjs が担う。

import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { readFileSync } from "node:fs";

const base = process.env.E2E_BASE_URL || "http://127.0.0.1:3100";
const cdpPort = process.env.E2E_CDP_PORT || "9333";
const cdpHttp = `http://127.0.0.1:${cdpPort}`;

if (typeof WebSocket === "undefined")
  throw new Error(
    "WebSocket が利用できません。Node 20 では --experimental-websocket が必要です（scripts/run-e2e-tests.mjs 経由で実行してください）。",
  );

let socket;
let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const failedResponses = [];

function send(method, params = {}) {
  const id = nextId;
  nextId += 1;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (result.exceptionDetails)
    throw new Error(
      result.exceptionDetails.exception?.description || "evaluate に失敗しました",
    );
  return result.result.value;
}
async function waitForText(text, timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const found = await evaluate(
      `document.body && document.body.innerText.includes(${JSON.stringify(text)})`,
    );
    if (found) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  const bodyText = await evaluate(
    "document.body ? document.body.innerText.slice(0, 2000) : ''",
  ).catch(() => "");
  throw new Error(
    `画面に「${text}」が現れませんでした。画面抜粋:\n${bodyText}`,
  );
}

before(async () => {
  let targets = await (await fetch(`${cdpHttp}/json/list`)).json();
  let page = targets.find((target) => target.type === "page");
  if (!page) {
    page = await (
      await fetch(`${cdpHttp}/json/new?${encodeURIComponent(base)}`, {
        method: "PUT",
      })
    ).json();
  }
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
      return;
    }
    if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error")
      consoleErrors.push(
        (message.params.args || [])
          .map((arg) => arg.value || arg.description || "")
          .join(" "),
      );
    if (message.method === "Runtime.exceptionThrown")
      consoleErrors.push(
        message.params.exceptionDetails?.exception?.description || "例外が発生しました",
      );
    if (
      message.method === "Network.responseReceived" &&
      message.params.response.status >= 400
    )
      failedResponses.push(
        `${message.params.response.status} ${message.params.response.url}`,
      );
  });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Page.navigate", { url: base });
  await waitForText("MODULE REGISTRY");
});

after(() => {
  socket?.close();
});

describe("e2e", () => {
  it("モジュールレジストリが描画される", async () => {
    // 📌 件数は API の実登録数に追随する（モジュール追加のたびに直さない）。
    const modulesResponse = await fetch(`${base}/api/modules`);
    const modulesData = await modulesResponse.json();
    await waitForText(`${modulesData.modules.length} modules`);
    const text = await evaluate("document.body.innerText");
    assert.ok(text.includes("ai.respond"));
    assert.ok(text.includes("text.summarize"));
    assert.ok(text.includes("knowledge.fetch"));
    const message = await evaluate(
      "document.querySelector('#message').value",
    );
    assert.ok(message.includes("mojuleagent"));
  });

  it("モジュール一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "モジュール検索",
      "モジュール検索の対象",
      "カテゴリで絞り込み",
      "除外カテゴリで絞り込み",
      "ポート型で絞り込み",
      "必須入力ポートの有無",
      "モジュールの最小ポート数",
      "モジュールの最大ポート数",
      "除外ポート型で絞り込み",
      "モジュールの最小入力ポート数",
      "モジュールの最大出力ポート数",
      "編集中のモジュールだけ表示",
      "モジュールの並び順",
      "マーケットプレイス検索",
      "マーケットプレイス検索の対象",
      "出所で絞り込み",
      "追加可否で絞り込み",
      "作者で絞り込み",
      "タグの有無",
      "除外作者で絞り込み",
      "ライセンスで絞り込み",
      "除外ライセンスで絞り込み",
      "マーケットプレイスの最小タグ数",
      "マーケットプレイスの最大ポート数",
      "版で絞り込み",
      "除外版で絞り込み",
      "入力ポート型で絞り込み",
      "出力ポート型で絞り込み",
      "モジュールの最小必須入力数",
      "モジュールの名前の最小文字数",
      "除外出所で絞り込み",
      "対応モジュールの有無",
      "マーケットプレイスの最小入力ポート数",
      "マーケットプレイスの最大出力ポート数",
      "モジュールの複合区分で絞り込み",
      "モジュールの除外複合区分で絞り込み",
      "モジュールのIDの最小文字数",
      "モジュールの最長ポート名の最大文字数",
      "モジュールの最小任意入力数",
      "モジュールの最大jsonポート数",
      "マーケットプレイスの複合区分で絞り込み",
      "マーケットプレイスの除外複合区分で絞り込み",
      "マーケットプレイスの作者の最小文字数",
      "マーケットプレイスの最長タグの最大文字数",
      "マーケットプレイスの最小textポート数",
      "モジュールの入出力の形区分で絞り込み",
      "モジュールの除外入出力の形区分で絞り込み",
      "モジュールのポート名合計の最小文字数",
      "モジュールの最長ポート説明の最大文字数",
      "マーケットプレイスの入出力の形区分で絞り込み",
      "マーケットプレイスの除外入出力の形区分で絞り込み",
      "マーケットプレイスのポート説明合計の最小文字数",
      "マーケットプレイスの最長ポート説明の最大文字数",
      "モジュールの詳細区分で絞り込み",
      "モジュールの除外詳細区分で絞り込み",
      "モジュールの最小合計文字数",
      "モジュールの最大最長項目文字数",
      "マーケットプレイスの詳細区分で絞り込み",
      "マーケットプレイスの除外詳細区分で絞り込み",
      "マーケットプレイスの最小合計文字数",
      "マーケットプレイスの最大最長項目文字数",
      "モジュールの拡張区分で絞り込み",
      "モジュールの除外拡張区分で絞り込み",
      "モジュールのID区分数で絞り込み",
      "モジュールの除外ID区分数で絞り込み",
      "モジュールの最小最短項目文字数",
      "モジュールの最大最短項目文字数",
      "マーケットプレイスの拡張区分で絞り込み",
      "マーケットプレイスの除外拡張区分で絞り込み",
      "マーケットプレイスのID区分数で絞り込み",
      "マーケットプレイスの最小最短項目文字数",
      "モジュールの全区分で絞り込み",
      "モジュールの除外全区分で絞り込み",
      "モジュールのID最初の区分の文字数で絞り込み",
      "モジュールの除外ID最後の区分の文字数で絞り込み",
      "モジュールの最小文字数差",
      "モジュールの最大文字数差",
      "マーケットプレイスの全区分で絞り込み",
      "マーケットプレイスの除外全区分で絞り込み",
      "マーケットプレイスのID最初の区分の文字数で絞り込み",
      "マーケットプレイスの除外ID最後の区分の文字数で絞り込み",
      "マーケットプレイスの最小文字数差",
      "マーケットプレイスの最大文字数差",
      "モジュールの完全区分で絞り込み",
      "モジュールの除外完全区分で絞り込み",
      "モジュールのカテゴリの文字数で絞り込み",
      "モジュールの除外版の文字数で絞り込み",
      "モジュールの最小中央値項目文字数",
      "モジュールの名前の単語数下限",
      "モジュールの説明の単語数下限",
      "マーケットプレイスの完全区分で絞り込み",
      "マーケットプレイスの除外完全区分で絞り込み",
      "マーケットプレイスのカテゴリの文字数で絞り込み",
      "マーケットプレイスの除外版の文字数で絞り込み",
      "マーケットプレイスの最小中央値項目文字数",
      "マーケットプレイスの名前の単語数下限",
      "マーケットプレイスの説明の単語数下限",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("メンバー一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "メンバー検索",
      "メンバー検索の対象",
      "メンバーのロールで絞り込み",
      "除外ロールで絞り込み",
      "メールドメインで絞り込み",
      "除外ドメインで絞り込み",
      "参加年で絞り込み",
      "除外参加年で絞り込み",
      "メンバーの名前の最小文字数",
      "メンバーの名前の最大文字数",
      "参加月で絞り込み",
      "除外参加月で絞り込み",
      "メンバーのメールの最小文字数",
      "メンバーの@より前の最大文字数",
      "権限区分で絞り込み",
      "除外権限区分で絞り込み",
      "メンバーの複合区分で絞り込み",
      "メンバーの除外複合区分で絞り込み",
      "参加年月で絞り込み",
      "除外参加年月で絞り込み",
      "メンバーのIDの最小文字数",
      "メンバーのドメインの最大文字数",
      "メンバーの状態区分で絞り込み",
      "メンバーの除外状態区分で絞り込み",
      "参加曜日で絞り込み",
      "除外参加曜日で絞り込み",
      "参加日で絞り込み",
      "除外参加日で絞り込み",
      "メンバーの名前とメールの合計最小文字数",
      "メンバーの最長項目の最大文字数",
      "メンバーのドメインの最小ラベル数",
      "メンバーの詳細区分で絞り込み",
      "メンバーの除外詳細区分で絞り込み",
      "参加時で絞り込み",
      "除外参加時で絞り込み",
      "メンバーの名前とメールとIDの合計最小文字数",
      "メンバーの最短項目の最大文字数",
      "メンバーの拡張区分で絞り込み",
      "メンバーの除外拡張区分で絞り込み",
      "参加分で絞り込み",
      "除外参加分で絞り込み",
      "メンバーの文字数差の最小値",
      "メンバーの文字数差の最大値",
      "メンバーの全区分で絞り込み",
      "メンバーの除外全区分で絞り込み",
      "参加秒で絞り込み",
      "除外参加秒で絞り込み",
      "メンバーの中央値項目の最小文字数",
      "メンバーの中央値項目の最大文字数",
      "メンバーの名前の単語数の最小値",
      "メンバーの名前の単語数の最大値",
      "メンバーの完全区分で絞り込み",
      "メンバーの除外完全区分で絞り込み",
      "参加ミリ秒で絞り込み",
      "除外参加ミリ秒で絞り込み",
      "メンバーのトップレベルドメインの文字数で絞り込み",
      "メンバーの除外トップレベルドメインの文字数で絞り込み",
      "メンバーの@より前の区分数の最小値",
      "メンバーの@より前の区分数の最大値",
      "メンバーのメールの単語数の最小値",
      "メンバーのメールの単語数の最大値",
      "メンバーの名前の最長単語の最小文字数",
      "メンバーの名前の最長単語の最大文字数",
      "メンバーの並び順",
      "メンバーの参加期間プリセット",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("APIキー一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "APIキー検索",
      "APIキー検索の対象",
      "APIキーのスコープで絞り込み",
      "除外スコープで絞り込み",
      "APIキーの状態で絞り込み",
      "APIキーのレート制限で絞り込み",
      "APIキーのレート制限の下限",
      "APIキーのレート制限の上限",
      "APIキーの利用有無で絞り込み",
      "APIキーの並び順",
      "APIキーの発行期間プリセット",
      "APIキー最終利用開始日",
      "APIキー最終利用終了日",
      "APIキーの発行年で絞り込み",
      "除外発行年で絞り込み",
      "APIキーのスコープ数の下限",
      "APIキーのスコープ数の上限",
      "APIキーの名前の最小文字数",
      "APIキーの名前の最大文字数",
      "APIキー失効開始日",
      "APIキー失効終了日",
      "APIキーの複合区分で絞り込み",
      "除外複合区分で絞り込み",
      "APIキーの権限区分で絞り込み",
      "除外権限区分で絞り込み",
      "APIキーの最終利用年で絞り込み",
      "除外最終利用年で絞り込み",
      "APIキーの失効年で絞り込み",
      "除外失効年で絞り込み",
      "APIキーの制限区分で絞り込み",
      "除外制限区分で絞り込み",
      "APIキーの発行年月で絞り込み",
      "除外発行年月で絞り込み",
      "APIキーの最終利用年月で絞り込み",
      "除外最終利用年月で絞り込み",
      "APIキーの失効年月で絞り込み",
      "除外失効年月で絞り込み",
      "APIキーの接頭辞の最小文字数",
      "APIキーの接頭辞の最大文字数",
      "APIキーのIDの最小文字数",
      "APIキーのIDの最大文字数",
      "APIキーの状態区分で絞り込み",
      "除外状態区分で絞り込み",
      "APIキーの発行曜日で絞り込み",
      "除外発行曜日で絞り込み",
      "APIキーの発行日で絞り込み",
      "除外発行日で絞り込み",
      "APIキーの名前と接頭辞の合計最小文字数",
      "APIキーの最長項目の最大文字数",
      "APIキーのスコープ名合計の最小文字数",
      "APIキーの詳細区分で絞り込み",
      "除外詳細区分で絞り込み",
      "APIキーの発行時で絞り込み",
      "除外発行時で絞り込み",
      "APIキーの名前と接頭辞とIDの合計最小文字数",
      "APIキーの最短項目の最大文字数",
      "APIキーの拡張区分で絞り込み",
      "除外拡張区分で絞り込み",
      "APIキーの発行分で絞り込み",
      "除外発行分で絞り込み",
      "APIキーの文字数差の最小値",
      "APIキーの文字数差の最大値",
      "APIキーの全区分で絞り込み",
      "APIキーの除外全区分で絞り込み",
      "APIキーの発行秒で絞り込み",
      "除外発行秒で絞り込み",
      "APIキーの中央値項目の最小文字数",
      "APIキーの中央値項目の最大文字数",
      "APIキーの名前の単語数の最小値",
      "APIキーの名前の単語数の最大値",
      "APIキーの完全区分で絞り込み",
      "APIキーの除外完全区分で絞り込み",
      "APIキーの発行ミリ秒で絞り込み",
      "APIキーの除外発行ミリ秒で絞り込み",
      "APIキーの接頭辞の末尾区画の文字数で絞り込み",
      "APIキーの除外接頭辞の末尾区画の文字数で絞り込み",
      "APIキーの接頭辞の区分数の最小値",
      "APIキーの接頭辞の区分数の最大値",
      "APIキーの名前と接頭辞の単語数の最小値",
      "APIキーの名前と接頭辞の単語数の最大値",
      "APIキーの名前の最長単語の最小文字数",
      "APIキーの名前の最長単語の最大文字数",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("招待一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "招待検索",
      "招待検索の対象",
      "招待のロールで絞り込み",
      "招待の状態で絞り込み",
      "招待の除外状態で絞り込み",
      "招待の除外ドメインで絞り込み",
      "招待の発行年で絞り込み",
      "招待の除外発行年で絞り込み",
      "招待の名前の最小文字数",
      "招待の名前の最大文字数",
      "招待の複合区分で絞り込み",
      "招待の除外複合区分で絞り込み",
      "招待の期限年で絞り込み",
      "招待の除外期限年で絞り込み",
      "招待のメールの最小文字数",
      "招待のメールの最大文字数",
      "招待の最小有効期間（日）",
      "招待の最大有効期間（日）",
      "招待の発行日時の記録で絞り込み",
      "招待の記録区分で絞り込み",
      "招待の除外記録区分で絞り込み",
      "招待の発行年月で絞り込み",
      "招待の除外発行年月で絞り込み",
      "招待の期限年月で絞り込み",
      "招待の除外期限年月で絞り込み",
      "招待の@より前の最小文字数",
      "招待の@より前の最大文字数",
      "招待のドメインの最小文字数",
      "招待のドメインの最大文字数",
      "招待の状態区分で絞り込み",
      "招待の除外状態区分で絞り込み",
      "招待の発行曜日で絞り込み",
      "招待の除外発行曜日で絞り込み",
      "招待の期限曜日で絞り込み",
      "招待の除外期限曜日で絞り込み",
      "招待の発行日で絞り込み",
      "招待の除外発行日で絞り込み",
      "招待の期限日で絞り込み",
      "招待の除外期限日で絞り込み",
      "招待の名前とメールの合計最小文字数",
      "招待の名前とメールの合計最大文字数",
      "招待の最長項目の最小文字数",
      "招待の最長項目の最大文字数",
      "招待のドメインの最小ラベル数",
      "招待のドメインの最大ラベル数",
      "招待の詳細区分で絞り込み",
      "招待の除外詳細区分で絞り込み",
      "招待の発行時で絞り込み",
      "招待の除外発行時で絞り込み",
      "招待の期限時で絞り込み",
      "招待の除外期限時で絞り込み",
      "招待の名前と@より前とドメインの合計最小文字数",
      "招待の最短項目の最大文字数",
      "招待の拡張区分で絞り込み",
      "招待の除外拡張区分で絞り込み",
      "招待の発行分で絞り込み",
      "招待の除外発行分で絞り込み",
      "招待の期限分で絞り込み",
      "招待の除外期限分で絞り込み",
      "招待の文字数差の最小値",
      "招待の文字数差の最大値",
      "招待の全区分で絞り込み",
      "招待の除外全区分で絞り込み",
      "招待の発行秒で絞り込み",
      "招待の除外発行秒で絞り込み",
      "招待の期限秒で絞り込み",
      "招待の除外期限秒で絞り込み",
      "招待の中央値項目の最小文字数",
      "招待の中央値項目の最大文字数",
      "招待の名前の単語数の最小値",
      "招待の名前の単語数の最大値",
      "招待の完全区分で絞り込み",
      "招待の除外完全区分で絞り込み",
      "招待の発行ミリ秒で絞り込み",
      "招待の除外発行ミリ秒で絞り込み",
      "招待の期限ミリ秒で絞り込み",
      "招待の除外期限ミリ秒で絞り込み",
      "招待のトップレベルドメインの文字数で絞り込み",
      "招待の除外トップレベルドメインの文字数で絞り込み",
      "招待の@より前の区分数の最小値",
      "招待の@より前の区分数の最大値",
      "招待の名前の最長単語の最小文字数",
      "招待の名前の最長単語の最大文字数",
      "招待の並び順",
      "招待の発行期間プリセット",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("ジョブ一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "ジョブ検索",
      "ジョブ検索の対象",
      "ジョブの状態で絞り込み",
      "ジョブの除外状態で絞り込み",
      "ジョブのエラー種別で絞り込み",
      "ジョブのエラーの有無で絞り込み",
      "ジョブの実行者で絞り込み",
      "ジョブのレシピで絞り込み",
      "ジョブの除外エラー種別で絞り込み",
      "ジョブの除外実行者で絞り込み",
      "ジョブの除外レシピで絞り込み",
      "ジョブの進捗段階で絞り込み",
      "ジョブの除外進捗段階で絞り込み",
      "ジョブの最小進捗率",
      "ジョブの最大進捗率",
      "ジョブの最小待ち時間（秒）",
      "ジョブの最大待ち時間（秒）",
      "ジョブの実行中・終了済みで絞り込み",
      "ジョブのキャンセル要求で絞り込み",
      "ジョブ開始開始日",
      "ジョブ開始終了日",
      "ジョブの投入年で絞り込み",
      "ジョブの除外投入年で絞り込み",
      "ジョブの実行者ロールで絞り込み",
      "ジョブの除外実行者ロールで絞り込み",
      "ジョブの最小入力文字数",
      "ジョブの最大入力文字数",
      "ジョブの最小レシピ名文字数",
      "ジョブの最大レシピ名文字数",
      "ジョブの開始記録の有無で絞り込み",
      "ジョブの終了記録の有無で絞り込み",
      "ジョブ終了開始日",
      "ジョブ終了終了日",
      "ジョブの複合区分で絞り込み",
      "ジョブの除外複合区分で絞り込み",
      "ジョブの投入年月で絞り込み",
      "ジョブの除外投入年月で絞り込み",
      "ジョブの開始年月で絞り込み",
      "ジョブの除外開始年月で絞り込み",
      "ジョブの終了年月で絞り込み",
      "ジョブの除外終了年月で絞り込み",
      "ジョブの最小ID文字数",
      "ジョブの最大ID文字数",
      "ジョブの最小エラーメッセージ文字数",
      "ジョブの最大エラーメッセージ文字数",
      "ジョブの最小進捗メッセージ文字数",
      "ジョブの最大進捗メッセージ文字数",
      "ジョブの状態区分で絞り込み",
      "ジョブの除外状態区分で絞り込み",
      "ジョブの投入曜日で絞り込み",
      "ジョブの除外投入曜日で絞り込み",
      "ジョブの開始曜日で絞り込み",
      "ジョブの除外開始曜日で絞り込み",
      "ジョブの終了曜日で絞り込み",
      "ジョブの除外終了曜日で絞り込み",
      "ジョブの投入日で絞り込み",
      "ジョブの除外投入日で絞り込み",
      "ジョブの開始日で絞り込み",
      "ジョブの除外開始日で絞り込み",
      "ジョブの終了日で絞り込み",
      "ジョブの除外終了日で絞り込み",
      "ジョブの最小合計文字数",
      "ジョブの最大合計文字数",
      "ジョブの最小最長項目文字数",
      "ジョブの最大最長項目文字数",
      "ジョブの最小レシピID文字数",
      "ジョブの最大レシピID文字数",
      "ジョブの詳細区分で絞り込み",
      "ジョブの除外詳細区分で絞り込み",
      "ジョブの投入時で絞り込み",
      "ジョブの除外投入時で絞り込み",
      "ジョブの開始時で絞り込み",
      "ジョブの除外開始時で絞り込み",
      "ジョブの終了時で絞り込み",
      "ジョブの除外終了時で絞り込み",
      "ジョブの入力とレシピ名とIDとレシピIDの合計最小文字数",
      "ジョブの入力とレシピ名とIDとレシピIDの合計最大文字数",
      "ジョブの最短項目の最小文字数",
      "ジョブの最短項目の最大文字数",
      "ジョブの拡張区分で絞り込み",
      "ジョブの除外拡張区分で絞り込み",
      "ジョブの投入分で絞り込み",
      "ジョブの除外投入分で絞り込み",
      "ジョブの開始分で絞り込み",
      "ジョブの除外開始分で絞り込み",
      "ジョブの終了分で絞り込み",
      "ジョブの除外終了分で絞り込み",
      "ジョブの文字数差の最小値",
      "ジョブの文字数差の最大値",
      "ジョブの全区分で絞り込み",
      "ジョブの除外全区分で絞り込み",
      "ジョブの投入秒で絞り込み",
      "ジョブの除外投入秒で絞り込み",
      "ジョブの開始秒で絞り込み",
      "ジョブの除外開始秒で絞り込み",
      "ジョブの終了秒で絞り込み",
      "ジョブの除外終了秒で絞り込み",
      "ジョブの中央値項目の最小文字数",
      "ジョブの中央値項目の最大文字数",
      "ジョブの入力の単語数の最小値",
      "ジョブの入力の単語数の最大値",
      "ジョブの最小所要時間（秒）",
      "ジョブの最大所要時間（秒）",
      "ジョブの並び順",
      "ジョブの投入期間プリセット",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("スケジュール一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "スケジュール検索",
      "スケジュールの検索対象",
      "スケジュールの有効状態で絞り込み",
      "スケジュールの除外最終結果で絞り込み",
      "スケジュールのエラーの有無で絞り込み",
      "スケジュールの期限状態で絞り込み",
      "スケジュールの除外期限状態で絞り込み",
      "スケジュールの間隔帯で絞り込み",
      "スケジュールの除外間隔帯で絞り込み",
      "スケジュールの最終実行の有無で絞り込み",
      "スケジュールの登録年で絞り込み",
      "スケジュールの除外登録年で絞り込み",
      "スケジュールの複合区分で絞り込み",
      "スケジュールの除外複合区分で絞り込み",
      "スケジュールの更新年で絞り込み",
      "スケジュールの除外更新年で絞り込み",
      "スケジュールの最終実行年で絞り込み",
      "スケジュールの除外最終実行年で絞り込み",
      "スケジュールの変更記録の有無で絞り込み",
      "スケジュールエラーの文字数下限",
      "スケジュールエラーの文字数上限",
      "スケジュールの状態区分で絞り込み",
      "スケジュールの除外状態区分で絞り込み",
      "スケジュールの登録年月で絞り込み",
      "スケジュールの除外登録年月で絞り込み",
      "スケジュールの更新年月で絞り込み",
      "スケジュールの除外更新年月で絞り込み",
      "スケジュールの最終実行年月で絞り込み",
      "スケジュールの除外最終実行年月で絞り込み",
      "スケジュールの次回年月で絞り込み",
      "スケジュールの除外次回年月で絞り込み",
      "スケジュールIDの文字数下限",
      "スケジュールIDの文字数上限",
      "スケジュールの詳細状態区分で絞り込み",
      "スケジュールの除外詳細状態区分で絞り込み",
      "スケジュールの登録曜日で絞り込み",
      "スケジュールの除外登録曜日で絞り込み",
      "スケジュールの更新曜日で絞り込み",
      "スケジュールの除外更新曜日で絞り込み",
      "スケジュールの最終実行曜日で絞り込み",
      "スケジュールの除外最終実行曜日で絞り込み",
      "スケジュールの次回曜日で絞り込み",
      "スケジュールの除外次回曜日で絞り込み",
      "スケジュールの登録日で絞り込み",
      "スケジュールの除外登録日で絞り込み",
      "スケジュールの更新日で絞り込み",
      "スケジュールの除外更新日で絞り込み",
      "スケジュールの最終実行日で絞り込み",
      "スケジュールの除外最終実行日で絞り込み",
      "スケジュールの次回日で絞り込み",
      "スケジュールの除外次回日で絞り込み",
      "スケジュールの最小合計文字数",
      "スケジュールの最大合計文字数",
      "スケジュールの最小最長項目文字数",
      "スケジュールの最大最長項目文字数",
      "スケジュールの最小レシピID文字数",
      "スケジュールの最大レシピID文字数",
      "スケジュールの詳細区分で絞り込み",
      "スケジュールの除外詳細区分で絞り込み",
      "スケジュールの登録時で絞り込み",
      "スケジュールの除外登録時で絞り込み",
      "スケジュールの更新時で絞り込み",
      "スケジュールの除外更新時で絞り込み",
      "スケジュールの最終実行時で絞り込み",
      "スケジュールの除外最終実行時で絞り込み",
      "スケジュールの次回時で絞り込み",
      "スケジュールの除外次回時で絞り込み",
      "スケジュールの最小合計（レシピID含む）文字数",
      "スケジュールの最大合計（レシピID含む）文字数",
      "スケジュールの最小最短項目文字数",
      "スケジュールの最大最短項目文字数",
      "スケジュールの拡張区分で絞り込み",
      "スケジュールの除外拡張区分で絞り込み",
      "スケジュールの登録分で絞り込み",
      "スケジュールの除外登録分で絞り込み",
      "スケジュールの更新分で絞り込み",
      "スケジュールの除外更新分で絞り込み",
      "スケジュールの最終実行分で絞り込み",
      "スケジュールの除外最終実行分で絞り込み",
      "スケジュールの次回分で絞り込み",
      "スケジュールの除外次回分で絞り込み",
      "スケジュールの文字数差の最小値",
      "スケジュールの文字数差の最大値",
      "スケジュールの全区分で絞り込み",
      "スケジュールの除外全区分で絞り込み",
      "スケジュールの登録秒で絞り込み",
      "スケジュールの除外登録秒で絞り込み",
      "スケジュールの更新秒で絞り込み",
      "スケジュールの除外更新秒で絞り込み",
      "スケジュールの最終実行秒で絞り込み",
      "スケジュールの除外最終実行秒で絞り込み",
      "スケジュールの次回秒で絞り込み",
      "スケジュールの除外次回秒で絞り込み",
      "スケジュールの中央値項目の最小文字数",
      "スケジュールの中央値項目の最大文字数",
      "スケジュールの入力の単語数の最小値",
      "スケジュールの入力の単語数の最大値",
      "スケジュール名の文字数下限",
      "スケジュール名の文字数上限",
      "スケジュール入力の文字数下限",
      "スケジュール入力の文字数上限",
      "スケジュールの最終結果で絞り込み",
      "スケジュールの並び順",
      "スケジュールの次回期間プリセット",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("Webhook一覧の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "Webhook検索",
      "Webhookの検索対象",
      "Webhookの状態で絞り込み",
      "Webhookの除外状態で絞り込み",
      "Webhookの利用有無で絞り込み",
      "Webhookの除外利用有無で絞り込み",
      "Webhookの並び順",
      "Webhookの発行期間プリセット",
      "Webhook最終利用開始日",
      "Webhookの複合区分で絞り込み",
      "Webhookの除外複合区分で絞り込み",
      "Webhookの発行年で絞り込み",
      "Webhookの除外発行年で絞り込み",
      "Webhookの名前文字数下限",
      "Webhookの名前文字数上限",
      "Webhook失効開始日",
      "Webhook失効終了日",
      "Webhookの最終利用年で絞り込み",
      "Webhookの除外最終利用年で絞り込み",
      "Webhookの失効年で絞り込み",
      "Webhookの除外失効年で絞り込み",
      "Webhookの公開接頭辞文字数下限",
      "Webhookの公開接頭辞文字数上限",
      "Webhookの有効期間下限",
      "Webhookの有効期間上限",
      "Webhookの発行年月で絞り込み",
      "Webhookの除外発行年月で絞り込み",
      "Webhookの最終利用年月で絞り込み",
      "Webhookの除外最終利用年月で絞り込み",
      "Webhookの失効年月で絞り込み",
      "Webhookの除外失効年月で絞り込み",
      "WebhookのID文字数下限",
      "WebhookのID文字数上限",
      "Webhookの状態区分で絞り込み",
      "Webhookの除外状態区分で絞り込み",
      "Webhookの発行曜日で絞り込み",
      "Webhookの除外発行曜日で絞り込み",
      "Webhookの最終利用曜日で絞り込み",
      "Webhookの除外最終利用曜日で絞り込み",
      "Webhookの失効曜日で絞り込み",
      "Webhookの除外失効曜日で絞り込み",
      "Webhookの発行日で絞り込み",
      "Webhookの除外発行日で絞り込み",
      "Webhookの最終利用日で絞り込み",
      "Webhookの除外最終利用日で絞り込み",
      "Webhookの失効日で絞り込み",
      "Webhookの除外失効日で絞り込み",
      "Webhookの最小合計文字数",
      "Webhookの最大合計文字数",
      "Webhookの最小最長項目文字数",
      "Webhookの最大最長項目文字数",
      "Webhookの最小レシピID文字数",
      "Webhookの最大レシピID文字数",
      "Webhookの詳細区分で絞り込み",
      "Webhookの除外詳細区分で絞り込み",
      "Webhookの発行時で絞り込み",
      "Webhookの除外発行時で絞り込み",
      "Webhookの最終利用時で絞り込み",
      "Webhookの除外最終利用時で絞り込み",
      "Webhookの失効時で絞り込み",
      "Webhookの除外失効時で絞り込み",
      "Webhookの最小合計（レシピID含む）文字数",
      "Webhookの最大合計（レシピID含む）文字数",
      "Webhookの最小最短項目文字数",
      "Webhookの最大最短項目文字数",
      "Webhookの拡張区分で絞り込み",
      "Webhookの除外拡張区分で絞り込み",
      "Webhookの発行分で絞り込み",
      "Webhookの除外発行分で絞り込み",
      "Webhookの最終利用分で絞り込み",
      "Webhookの除外最終利用分で絞り込み",
      "Webhookの失効分で絞り込み",
      "Webhookの除外失効分で絞り込み",
      "Webhookの文字数差の最小値",
      "Webhookの文字数差の最大値",
      "Webhookの全区分で絞り込み",
      "Webhookの除外全区分で絞り込み",
      "Webhookの発行秒で絞り込み",
      "Webhookの除外発行秒で絞り込み",
      "Webhookの最終利用秒で絞り込み",
      "Webhookの除外最終利用秒で絞り込み",
      "Webhookの失効秒で絞り込み",
      "Webhookの除外失効秒で絞り込み",
      "Webhookの最小中央値項目文字数",
      "Webhookの最大中央値項目文字数",
      "Webhookの名前の単語数の下限",
      "Webhookの名前の単語数の上限",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("利用状況の集計の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "利用状況検索",
      "利用状況の検索対象",
      "利用状況の実行者で絞り込み",
      "利用状況の除外実行者で絞り込み",
      "利用状況の起動経路で絞り込み",
      "利用状況のエラー種別で絞り込み",
      "利用状況の使用モジュールで絞り込み",
      "利用状況の回数の下限",
      "利用状況の回数の上限",
      "利用状況の成否で絞り込み",
      "利用状況のモードで絞り込み",
      "利用状況のレシピIDで絞り込み",
      "利用状況の並び順",
      "利用状況の期間プリセット",
      "利用状況の除外成否で絞り込み",
      "利用状況の除外モードで絞り込み",
      "利用状況の除外レシピで絞り込み",
      "利用状況の除外起動経路で絞り込み",
      "利用状況の除外モジュールで絞り込み",
      "利用状況のロールで絞り込み",
      "利用状況の除外ロールで絞り込み",
      "利用状況のエラー文の有無で絞り込み",
      "利用状況のレシピ版記録の有無で絞り込み",
      "利用状況のレシピ版で絞り込み",
      "利用状況の失敗数の下限",
      "利用状況の失敗数の上限",
      "利用状況の成功率の下限",
      "利用状況の成功率の上限",
      "利用状況の平均所要時間の下限",
      "利用状況の平均所要時間の上限",
      "利用状況の成否区分で絞り込み",
      "利用状況の除外成否区分で絞り込み",
      "利用状況の最終実行年で絞り込み",
      "利用状況の除外最終実行年で絞り込み",
      "利用状況の成功数の下限",
      "利用状況の成功数の上限",
      "利用状況の名前文字数の下限",
      "利用状況の名前文字数の上限",
      "利用状況の複合区分で絞り込み",
      "利用状況の除外複合区分で絞り込み",
      "利用状況の最終実行年月で絞り込み",
      "利用状況の除外最終実行年月で絞り込み",
      "利用状況のID文字数の下限",
      "利用状況のID文字数の上限",
      "利用状況のLLM割合の下限",
      "利用状況のLLM割合の上限",
      "利用状況の詳細状態区分で絞り込み",
      "利用状況の除外詳細状態区分で絞り込み",
      "利用状況の最終実行曜日で絞り込み",
      "利用状況の除外最終実行曜日で絞り込み",
      "利用状況の最終実行日で絞り込み",
      "利用状況の除外最終実行日で絞り込み",
      "利用状況の合計文字数の下限",
      "利用状況の合計文字数の上限",
      "利用状況の最長項目文字数の下限",
      "利用状況の最長項目文字数の上限",
      "利用状況のLLM回数の下限",
      "利用状況のLLM回数の上限",
      "利用状況のデモ回数の下限",
      "利用状況のデモ回数の上限",
      "利用状況の詳細区分で絞り込み",
      "利用状況の除外詳細区分で絞り込み",
      "利用状況の最終実行時で絞り込み",
      "利用状況の除外最終実行時で絞り込み",
      "利用状況の最初の実行時で絞り込み",
      "利用状況の除外最初の実行時で絞り込み",
      "利用状況の最短項目文字数の下限",
      "利用状況の最短項目文字数の上限",
      "利用状況の拡張区分で絞り込み",
      "利用状況の除外拡張区分で絞り込み",
      "利用状況の最終実行分で絞り込み",
      "利用状況の除外最終実行分で絞り込み",
      "利用状況の最初の実行分で絞り込み",
      "利用状況の除外最初の実行分で絞り込み",
      "利用状況の文字数差の下限",
      "利用状況の文字数差の上限",
      "利用状況の全区分で絞り込み",
      "利用状況の除外全区分で絞り込み",
      "利用状況の最終実行秒で絞り込み",
      "利用状況の除外最終実行秒で絞り込み",
      "利用状況の最初の実行秒で絞り込み",
      "利用状況の除外最初の実行秒で絞り込み",
      "利用状況の中央値項目文字数の下限",
      "利用状況の中央値項目文字数の上限",
      "利用状況の名前の単語数の下限",
      "利用状況の名前の単語数の上限",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("バージョン履歴の絞り込み部品がある", async () => {
    const labels = await evaluate(
      "[...document.querySelectorAll('input, select')].map((el) => el.getAttribute('aria-label'))",
    );
    for (const label of [
      "バージョン履歴検索",
      "バージョン履歴の検索対象",
      "バージョン履歴の種別で絞り込み",
      "バージョン履歴の除外種別で絞り込み",
      "バージョン履歴の除外現在・過去で絞り込み",
      "バージョン履歴の除外モジュールで絞り込み",
      "バージョン履歴の除外タグで絞り込み",
      "バージョン履歴の説明の有無で絞り込み",
      "バージョン履歴のタグの有無で絞り込み",
      "バージョン履歴のタイムアウト設定で絞り込み",
      "バージョン履歴の除外タイムアウト設定で絞り込み",
      "バージョン履歴の保存年で絞り込み",
      "バージョン履歴の除外保存年で絞り込み",
      "バージョン履歴の最小モジュール数",
      "バージョン履歴の最大モジュール数",
      "バージョン履歴の最小タイムアウト秒",
      "バージョン履歴の最大タイムアウト秒",
      "バージョン履歴の最小名前文字数",
      "バージョン履歴の最大名前文字数",
      "バージョン履歴の最小説明文字数",
      "バージョン履歴の最大説明文字数",
      "バージョン履歴の最小タグ数",
      "バージョン履歴の最大タグ数",
      "バージョン履歴の現在・過去で絞り込み",
      "バージョン履歴の使用モジュールで絞り込み",
      "バージョン履歴のタグで絞り込み",
      "バージョン履歴の並び順",
      "バージョン履歴の保存期間プリセット",
      "バージョン履歴の複合区分で絞り込み",
      "バージョン履歴の除外複合区分で絞り込み",
      "バージョン履歴の保存月で絞り込み",
      "バージョン履歴の除外保存月で絞り込み",
      "バージョン履歴の最小復元元",
      "バージョン履歴の最大復元元",
      "バージョン履歴の最小設定ノード数",
      "バージョン履歴の最大設定ノード数",
      "バージョン履歴の最小最長タグ文字数",
      "バージョン履歴の最大最長タグ文字数",
      "バージョン履歴の状態区分で絞り込み",
      "バージョン履歴の除外状態区分で絞り込み",
      "バージョン履歴の保存年月で絞り込み",
      "バージョン履歴の除外保存年月で絞り込み",
      "バージョン履歴の最小最長モジュールID文字数",
      "バージョン履歴の最大最長モジュールID文字数",
      "バージョン履歴の最小設定文字数",
      "バージョン履歴の最大設定文字数",
      "バージョン履歴の詳細状態区分で絞り込み",
      "バージョン履歴の除外詳細状態区分で絞り込み",
      "バージョン履歴の保存曜日で絞り込み",
      "バージョン履歴の除外保存曜日で絞り込み",
      "バージョン履歴の保存日で絞り込み",
      "バージョン履歴の除外保存日で絞り込み",
      "バージョン履歴の最小合計文字数",
      "バージョン履歴の最大合計文字数",
      "バージョン履歴の最小最長項目文字数",
      "バージョン履歴の最大最長項目文字数",
      "バージョン履歴の拡張区分で絞り込み",
      "バージョン履歴の除外拡張区分で絞り込み",
      "バージョン履歴の保存時で絞り込み",
      "バージョン履歴の除外保存時で絞り込み",
      "バージョン履歴の最小最短項目文字数",
      "バージョン履歴の最大最短項目文字数",
      "バージョン履歴の全区分で絞り込み",
      "バージョン履歴の除外全区分で絞り込み",
      "バージョン履歴の保存分で絞り込み",
      "バージョン履歴の除外保存分で絞り込み",
      "バージョン履歴の文字数差の下限",
      "バージョン履歴の文字数差の上限",
      "バージョン履歴の完全区分で絞り込み",
      "バージョン履歴の除外完全区分で絞り込み",
      "バージョン履歴の保存秒で絞り込み",
      "バージョン履歴の除外保存秒で絞り込み",
      "バージョン履歴の中央値項目文字数の下限",
      "バージョン履歴の中央値項目文字数の上限",
      "バージョン履歴の名前の単語数の下限",
      "バージョン履歴の名前の単語数の上限",
      "バージョン履歴の説明の単語数の下限",
      "バージョン履歴の説明の単語数の上限",
    ])
      assert.ok(labels.includes(label), label);
  });

  it("本文へスキップでき、見出しと名前で画面を移動できる", async () => {
    // ♿ 最初の Tab でスキップリンクへ移り、Enter で本文へフォーカスする。
    await evaluate("document.activeElement?.blur()");
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Tab",
      code: "Tab",
      windowsVirtualKeyCode: 9,
    });
    assert.equal(
      await evaluate("document.activeElement?.className"),
      "skip-link",
    );
    assert.equal(
      await evaluate(
        "getComputedStyle(document.activeElement).transform !== 'none'",
      ),
      false,
      "フォーカスしたスキップリンクが見えること",
    );
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    await send("Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
    });
    assert.equal(await evaluate("document.activeElement?.id"), "main-content");
    const structure = await evaluate(`({
      h1: document.querySelectorAll("h1").length,
      h2: document.querySelectorAll("h2").length,
      main: document.querySelectorAll("main").length,
      footerInMain: Boolean(document.querySelector("main footer")),
      labelledSections: document.querySelectorAll("section[aria-labelledby]").length,
      addLabels: [...document.querySelectorAll(".module-actions button")]
        .map((button) => button.getAttribute("aria-label")),
      moveLabels: [...document.querySelectorAll(".editor-node button")]
        .map((button) => button.getAttribute("aria-label")),
    })`);
    assert.equal(structure.h1, 1);
    assert.ok(structure.h2 >= 16);
    assert.equal(structure.main, 1);
    assert.equal(structure.footerInMain, false);
    assert.ok(structure.labelledSections >= 10);
    assert.ok(structure.addLabels.every((label) => label?.endsWith("を追加")));
    assert.ok(
      structure.moveLabels.some((label) => label?.includes("を上へ移動")),
    );
  });

  it("標準レシピを画面から実行すると結果と履歴が表示される", async () => {
    await evaluate(`(() => {
      const button = [...document.querySelectorAll("form.runner button")]
        .find((item) => item.textContent.trim() === "レシピを実行");
      if (!button) throw new Error("実行ボタンが見つかりません");
      button.click();
      return true;
    })()`);
    await waitForText("実行結果");
    await waitForText("LOCAL DEMO");
    const answer = await evaluate(
      "document.querySelector('.answer p')?.textContent || ''",
    );
    assert.match(answer, /mojuleagentの考え方/);
    const bodyText = await evaluate("document.body.innerText");
    assert.ok(bodyText.includes("RUN "));
    await waitForText("recent runs");
    const historyCount = await evaluate(
      "document.querySelectorAll('.history-grid button').length",
    );
    assert.ok(historyCount > 0, "実行履歴ボタンが表示されること");
  });

  it("レシピを保存すると一覧に現れ、API からも取得できる", async () => {
    await evaluate(`(() => {
      const button = [...document.querySelectorAll(".recipe-tools button")]
        .find((item) => item.textContent.trim() === "保存");
      if (!button) throw new Error("保存ボタンが見つかりません");
      button.click();
      return true;
    })()`);
    const deadline = Date.now() + 15_000;
    let saved = false;
    while (Date.now() < deadline && !saved) {
      saved = await evaluate(`[...document.querySelectorAll(".saved-grid button")]
        .some((item) => item.textContent.includes("My first recipe"))`);
      if (!saved)
        await new Promise((resolve) => setTimeout(resolve, 250));
    }
    assert.ok(saved, "保存したレシピが一覧に表示されること");
    const response = await fetch(`${base}/api/recipes`);
    const data = await response.json();
    assert.ok(
      data.recipes.some((recipe) => recipe.name === "My first recipe"),
      "API の一覧にも保存レシピがあること",
    );
  });

  it("ショートカット一覧を開閉でき、入力中は単独キーを横取りしない", async () => {
    const dispatchKey = (init) =>
      evaluate(`(() => {
        const event = new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          ...${JSON.stringify(init)},
        });
        (document.activeElement || document.body).dispatchEvent(event);
        return event.defaultPrevented;
      })()`);
    await evaluate("document.querySelector('#message').focus()");
    assert.equal(
      await dispatchKey({ key: "?", shiftKey: true }),
      false,
      "入力中の ? は通常入力として扱うこと",
    );
    assert.equal(
      await evaluate("Boolean(document.querySelector('.shortcut-dialog'))"),
      false,
    );
    // 📌 入力欄の外へ出た状態にする（body.focus() では入力欄に残る場合がある）。
    await evaluate("document.activeElement?.blur()");
    assert.equal(await dispatchKey({ key: "?", shiftKey: true }), true);
    await waitForText("キーボードショートカット");
    await waitForText("Ctrl / Cmd + Enter");
    assert.equal(
      await evaluate("document.activeElement?.textContent.trim()"),
      "閉じる",
    );
    assert.equal(await dispatchKey({ key: "Escape" }), true);
    assert.equal(
      await evaluate("Boolean(document.querySelector('.shortcut-dialog'))"),
      false,
    );
    assert.equal(
      await dispatchKey({ key: "h", code: "KeyH", altKey: true }),
      true,
    );
    assert.equal(
      await evaluate("document.activeElement?.id"),
      "history-search",
    );
    await evaluate("document.querySelector('#message').focus()");
    assert.equal(
      await dispatchKey({ key: "Enter", ctrlKey: true }),
      true,
      "入力中でも Ctrl + Enter で実行できること",
    );
    await waitForText("実行結果");
  });

  it("レシピ編集を取り消し・やり直しできる", async () => {
    const setRecipeName = (value) =>
      evaluate(`(() => {
        const input = document.querySelector(
          ".recipe-tools input[aria-label='レシピ名']",
        );
        if (!input) throw new Error("レシピ名の入力欄が見つかりません");
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set;
        setter.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.focus();
        return input.value;
      })()`);
    const recipeName = () =>
      evaluate(
        "document.querySelector(\".recipe-tools input[aria-label='レシピ名']\")?.value",
      );
    const clickHistoryButton = (label) =>
      evaluate(`(() => {
        const button = [...document.querySelectorAll(".recipe-tools button")]
          .find((item) => item.textContent.trim() === ${JSON.stringify(label)});
        if (!button) throw new Error("履歴ボタンが見つかりません");
        button.click();
        return button.disabled;
      })()`);
    const dispatchKey = (init) =>
      evaluate(`(() => {
        const event = new KeyboardEvent("keydown", {
          bubbles: true,
          cancelable: true,
          ...${JSON.stringify(init)},
        });
        (document.activeElement || document.body).dispatchEvent(event);
        return event.defaultPrevented;
      })()`);

    const original = await recipeName();
    await setRecipeName("Undo check recipe");
    assert.equal(await recipeName(), "Undo check recipe");
    await clickHistoryButton("取り消し");
    assert.equal(await recipeName(), original);
    await clickHistoryButton("やり直し");
    assert.equal(await recipeName(), "Undo check recipe");
    // ↩️ 編集欄の中では Ctrl + Z がレシピ編集の取り消しになる。
    await evaluate(
      "document.querySelector(\".recipe-tools input[aria-label='レシピ名']\").focus()",
    );
    assert.equal(await dispatchKey({ key: "z", ctrlKey: true }), true);
    assert.equal(await recipeName(), original);
    assert.equal(
      await dispatchKey({ key: "Z", ctrlKey: true, shiftKey: true }),
      true,
    );
    assert.equal(await recipeName(), "Undo check recipe");
    // 📌 編集欄以外では標準の取り消しを横取りしない。
    await evaluate("document.querySelector('#message').focus()");
    assert.equal(await dispatchKey({ key: "z", ctrlKey: true }), false);
    assert.equal(await recipeName(), "Undo check recipe");
    await clickHistoryButton("取り消し");
    assert.equal(await recipeName(), original);
  });

  it("下書きが自動保存され、再読み込みで復元・破棄できる", async () => {
    const setRecipeName = (value) =>
      evaluate(`(() => {
        const input = document.querySelector(
          ".recipe-tools input[aria-label='レシピ名']",
        );
        if (!input) throw new Error("レシピ名の入力欄が見つかりません");
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set;
        setter.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event("input", { bubbles: true }));
        return input.value;
      })()`);
    const recipeName = () =>
      evaluate(
        "document.querySelector(\".recipe-tools input[aria-label='レシピ名']\")?.value",
      );
    const original = await recipeName();
    await setRecipeName("Draft check recipe");
    await waitForText("下書きを自動保存しました");
    const stored = await evaluate(
      "window.localStorage.getItem('mojule.recipe-draft')",
    );
    assert.ok(stored?.includes("Draft check recipe"));
    await send("Page.reload", { ignoreCache: true });
    await waitForText("ブラウザ内の下書きを復元しました");
    assert.equal(await recipeName(), "Draft check recipe");
    await evaluate(`(() => {
      const button = [...document.querySelectorAll(".draft-status button")]
        .find((item) => item.textContent.trim() === "下書きを破棄");
      if (!button) throw new Error("下書きを破棄するボタンが見つかりません");
      button.click();
      return true;
    })()`);
    await waitForText("未保存の下書きはありません");
    assert.equal(await recipeName(), original);
    assert.equal(
      await evaluate("window.localStorage.getItem('mojule.recipe-draft')"),
      null,
    );
  });

  it("表示言語を英語へ切り替えられ、再読み込み後も保たれる", async () => {
    const switchLocale = (value) =>
      evaluate(`(() => {
        const select = document.querySelector(".locale-switch select");
        if (!select) throw new Error("表示言語の切替が見つかりません");
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLSelectElement.prototype,
          "value",
        ).set;
        setter.call(select, ${JSON.stringify(value)});
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return select.value;
      })()`);
    await switchLocale("en");
    await waitForText("Run recipe");
    await waitForText("Add modules to recombine recipes");
    const lang = await evaluate("document.documentElement.lang");
    assert.equal(lang, "en");
    await send("Page.reload", { ignoreCache: true });
    await waitForText("Run recipe");
    await switchLocale("ja");
    await waitForText("レシピを実行");
  });

  it("テーマをダークへ切り替えられ、再読み込み後も保たれる", async () => {
    const switchTheme = (value) =>
      evaluate(`(() => {
        const select = document.querySelector(".theme-switch select");
        if (!select) throw new Error("テーマの切替が見つかりません");
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLSelectElement.prototype,
          "value",
        ).set;
        setter.call(select, ${JSON.stringify(value)});
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return select.value;
      })()`);
    const themeState = () =>
      evaluate(`({
        theme: document.documentElement.dataset.theme,
        stored: window.localStorage.getItem("mojule.theme"),
        background: getComputedStyle(document.body).backgroundColor,
        colorScheme: document.documentElement.style.colorScheme,
      })`);
    assert.deepEqual(await themeState(), {
      theme: "light",
      stored: "light",
      background: "rgb(245, 247, 243)",
      colorScheme: "light",
    });
    await switchTheme("dark");
    // 📌 背景色の遷移（0.2 秒）が終わってから最終色を確認する。
    await new Promise((resolve) => setTimeout(resolve, 350));
    assert.deepEqual(await themeState(), {
      theme: "dark",
      stored: "dark",
      background: "rgb(15, 21, 17)",
      colorScheme: "dark",
    });
    await send("Page.reload", { ignoreCache: true });
    await waitForText("MODULE REGISTRY");
    assert.equal((await themeState()).theme, "dark");
    await switchTheme("light");
    assert.equal((await themeState()).theme, "light");
  });

  it("表示密度をコンパクトへ切り替えられ、再読み込み後も保たれる", async () => {
    const switchDensity = (value) =>
      evaluate(`(() => {
        const select = document.querySelector(".density-switch select");
        if (!select) throw new Error("表示密度の切替が見つかりません");
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLSelectElement.prototype,
          "value",
        ).set;
        setter.call(select, ${JSON.stringify(value)});
        select.dispatchEvent(new Event("change", { bubbles: true }));
        return select.value;
      })()`);
    const densityState = () =>
      evaluate(`({
        density: document.documentElement.dataset.density,
        stored: window.localStorage.getItem("mojule.density"),
        panelPadding: getComputedStyle(
          document.querySelector(".history-panel"),
        ).paddingTop,
      })`);
    assert.deepEqual(await densityState(), {
      density: "standard",
      stored: "standard",
      panelPadding: "24px",
    });
    await switchDensity("compact");
    assert.deepEqual(await densityState(), {
      density: "compact",
      stored: "compact",
      panelPadding: "16px",
    });
    await send("Page.reload", { ignoreCache: true });
    await waitForText("MODULE REGISTRY");
    assert.equal((await densityState()).density, "compact");
    await switchDensity("spacious");
    assert.equal((await densityState()).panelPadding, "32px");
    await switchDensity("standard");
    assert.equal((await densityState()).density, "standard");
  });

  it("印刷メディアでは白地・操作部品なし・1 カラムになる", async () => {
    const printState = () =>
      evaluate(`({
        switches: getComputedStyle(
          document.querySelector(".display-switches"),
        ).display,
        button: getComputedStyle(
          document.querySelector(".runner-actions button"),
        ).display,
        background: getComputedStyle(document.body).backgroundColor,
        heroColumns: getComputedStyle(document.querySelector(".hero"))
          .gridTemplateColumns.split(" ").length,
      })`);
    // 📌 狭い画面では元から 1 カラムのため、広い画面で比べる。
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1280,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    // 📌 画面表示では切替もボタンも見え、ヒーローは 2 カラム。
    const screen = await printState();
    assert.notEqual(screen.switches, "none");
    assert.notEqual(screen.button, "none");
    assert.equal(screen.heroColumns, 2);
    await send("Emulation.setEmulatedMedia", { media: "print" });
    try {
      assert.deepEqual(await printState(), {
        switches: "none",
        button: "none",
        background: "rgb(255, 255, 255)",
        heroColumns: 1,
      });
    } finally {
      await send("Emulation.setEmulatedMedia", { media: "" });
      await send("Emulation.clearDeviceMetricsOverride");
    }
    // 📌 印刷メディアを解除すると画面表示へ戻る。
    assert.notEqual((await printState()).switches, "none");
  });

  it("オフライン表示から再試行で復帰できる", async () => {
    // 📡 実ネットワークは切らず、ブラウザの切断・復帰イベントで確認する。
    await evaluate(`window.dispatchEvent(new Event("offline"))`);
    await waitForText("接続が切れています");
    const offline = await evaluate(`({
      role: document.querySelector(".connection-banner")?.getAttribute("role"),
      retry: [...document.querySelectorAll(".connection-banner button")]
        .some((button) => button.textContent.trim() === "再試行"),
    })`);
    assert.deepEqual(offline, { role: "alert", retry: true });
    await evaluate(`(() => {
      const button = [...document.querySelectorAll(".connection-banner button")]
        .find((item) => item.textContent.trim() === "再試行");
      if (!button) throw new Error("再試行ボタンが見つかりません");
      button.click();
      return true;
    })()`);
    await waitForText("接続が戻りました");
    assert.equal(
      await evaluate(
        `document.querySelector(".connection-banner")?.className || ""`,
      ),
      "connection-banner connection-recovered",
    );
  });

  it("静的アセットは圧縮・長期キャッシュで配信される", async () => {
    const index = await fetch(`${base}/`);
    assert.equal(index.headers.get("cache-control"), "no-cache");
    const html = await index.text();
    const asset = html.match(/\/assets\/[^"']+\.js/)?.[0];
    assert.ok(asset, "JS アセットの参照があること");
    const response = await fetch(`${base}${asset}`, {
      headers: { "accept-encoding": "br" },
    });
    assert.equal(response.headers.get("content-encoding"), "br");
    assert.match(
      response.headers.get("cache-control") || "",
      /max-age=31536000, immutable/,
    );
    assert.match(response.headers.get("vary") || "", /Accept-Encoding/);
    await response.arrayBuffer();
  });

  it("ホーム画面へ追加できる形で配信され Service Worker が登録される", async () => {
    const manifestResponse = await fetch(`${base}/manifest.webmanifest`);
    assert.equal(manifestResponse.status, 200);
    assert.match(
      manifestResponse.headers.get("content-type") || "",
      /application\/manifest\+json/,
    );
    const manifest = await manifestResponse.json();
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.start_url, "/");
    for (const icon of manifest.icons) {
      const iconResponse = await fetch(`${base}${icon.src}`);
      assert.equal(iconResponse.status, 200, icon.src);
      assert.match(iconResponse.headers.get("content-type") || "", /image\/png/);
      await iconResponse.arrayBuffer();
    }
    const swResponse = await fetch(`${base}/sw.js`);
    assert.equal(swResponse.status, 200);
    assert.equal(swResponse.headers.get("cache-control"), "no-cache");
    assert.equal(swResponse.headers.get("service-worker-allowed"), "/");
    const swSource = await swResponse.text();
    // 📌 版数は package.json に追随し、更新のたびに直さない。
    const { version } = JSON.parse(readFileSync("package.json", "utf8"));
    assert.ok(swSource.includes(`mojule-shell-${version}-`));
    assert.ok(!swSource.includes("__PRECACHE_URLS__"));
    const registration = await evaluate(`(async () => {
      const ready = await navigator.serviceWorker.ready;
      const names = await caches.keys();
      return {
        script: ready.active?.scriptURL || "",
        caches: names.filter((name) => name.startsWith("mojule-shell-")),
        manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
      };
    })()`);
    assert.ok(registration.script.endsWith("/sw.js"), registration.script);
    assert.ok(registration.caches.length >= 1, registration.caches.join(","));
    assert.equal(registration.manifest, "/manifest.webmanifest");
  });

  it("実行完了通知は既定で無効になっている", async () => {
    const state = await evaluate(`(() => {
      const button = [...document.querySelectorAll(".display-switches button")]
        .find((item) => item.textContent.includes("完了通知"));
      return {
        text: button?.textContent.trim() || "",
        pressed: button?.getAttribute("aria-pressed") || "",
        stored: localStorage.getItem("mojule.notifications"),
      };
    })()`);
    assert.equal(state.pressed, "false");
    assert.equal(state.stored, "false");
    assert.match(state.text, /完了通知/);
  });

  it("実行履歴をレシピ・期間などで絞り込み、条件をクリアできる", async () => {
    const state = await evaluate(`(() => {
      const labels = [...document.querySelectorAll("[aria-label]")]
        .map((item) => item.getAttribute("aria-label"));
      const clear = [...document.querySelectorAll("button")]
        .find((item) => item.textContent.includes("条件をクリア"));
      return {
        labels,
        clearDisabled: clear?.disabled ?? null,
        text: document.querySelector("#run-history-title")
          ?.closest("section")?.textContent || "",
      };
    })()`);
    for (const label of [
      "レシピで絞り込み",
      "レシピ版",
      "実行履歴の検索対象",
      "実行履歴の除外成否で絞り込み",
      "実行履歴の除外モードで絞り込み",
      "実行履歴の除外実行者で絞り込み",
      "実行履歴の除外起動経路で絞り込み",
      "実行履歴のエラーの有無で絞り込み",
      "実行履歴のレシピ版の記録で絞り込み",
      "実行履歴の使用モジュールで絞り込み",
      "実行履歴のステップ数の下限",
      "実行履歴のステップ数の上限",
      "実行履歴の除外レシピで絞り込み",
      "実行履歴の除外エラー種別で絞り込み",
      "実行履歴のロールで絞り込み",
      "実行履歴の除外ロールで絞り込み",
      "実行履歴の実行年で絞り込み",
      "実行履歴の除外実行年で絞り込み",
      "実行履歴の入力文字数下限",
      "実行履歴の入力文字数上限",
      "実行履歴の除外モジュールで絞り込み",
      "実行履歴の使用モジュール種類数の下限",
      "実行履歴の使用モジュール種類数の上限",
      "実行履歴の複合区分で絞り込み",
      "実行履歴の除外複合区分で絞り込み",
      "実行履歴の実行月で絞り込み",
      "実行履歴の除外実行月で絞り込み",
      "実行履歴の出力文字数下限",
      "実行履歴の出力文字数上限",
      "実行履歴のエラー文字数下限",
      "実行履歴のエラー文字数上限",
      "実行履歴の実行区分で絞り込み",
      "実行履歴の除外実行区分で絞り込み",
      "実行履歴の実行年月で絞り込み",
      "実行履歴の除外実行年月で絞り込み",
      "実行履歴の実行曜日で絞り込み",
      "実行履歴の除外実行曜日で絞り込み",
      "実行履歴のID文字数下限",
      "実行履歴のID文字数上限",
      "実行履歴のレシピID文字数下限",
      "実行履歴のレシピID文字数上限",
      "実行履歴の実行者名文字数下限",
      "実行履歴の実行者名文字数上限",
      "実行履歴の詳細区分で絞り込み",
      "実行履歴の除外詳細区分で絞り込み",
      "実行履歴の実行日で絞り込み",
      "実行履歴の除外実行日で絞り込み",
      "実行履歴の最小合計文字数",
      "実行履歴の最大合計文字数",
      "実行履歴の最小最長項目文字数",
      "実行履歴の最大最長項目文字数",
      "実行履歴の拡張区分で絞り込み",
      "実行履歴の除外拡張区分で絞り込み",
      "実行履歴の実行時で絞り込み",
      "実行履歴の除外実行時で絞り込み",
      "実行履歴の最小最短項目文字数",
      "実行履歴の最大最短項目文字数",
      "実行履歴の全区分で絞り込み",
      "実行履歴の除外全区分で絞り込み",
      "実行履歴の実行分で絞り込み",
      "実行履歴の除外実行分で絞り込み",
      "実行履歴の完全区分で絞り込み",
      "実行履歴の除外完全区分で絞り込み",
      "実行履歴の実行秒で絞り込み",
      "実行履歴の除外実行秒で絞り込み",
      "実行履歴の最小中央値項目文字数",
      "実行履歴の最大中央値項目文字数",
      "実行履歴の実行者名の単語数の下限",
      "実行履歴の実行者名の単語数の上限",
      "実行履歴の入力の単語数の下限",
      "実行履歴の入力の単語数の上限",
      "実行履歴の最小文字数差",
      "実行履歴の最大文字数差",
      "所要時間の下限（ミリ秒）",
      "所要時間の上限（ミリ秒）",
      "期間のプリセット",
    ])
      assert.ok(state.labels.includes(label), label);
    assert.equal(state.clearDisabled, true);
    assert.match(state.text, /recent runs/);
  });

  it("監査ログを操作種別・対象・期間などで絞り込み、条件をクリアできる", async () => {
    const state = await evaluate(`(() => {
      const labels = [...document.querySelectorAll("[aria-label]")]
        .map((item) => item.getAttribute("aria-label"));
      const section = document.querySelector("#audit-log-title")
        ?.closest("section");
      const clear = [...(section?.querySelectorAll("button") || [])]
        .find((item) => item.textContent.includes("条件をクリア"));
      return {
        labels,
        clearDisabled: clear?.disabled ?? null,
        text: section?.textContent || "",
      };
    })()`);
    for (const label of [
      "監査ログの操作種別",
      "監査ログの対象検索",
      "監査ログの補足検索",
      "監査ログの対象の有無",
      "監査ログの補足の有無",
      "監査ログの期間プリセット",
      "監査ログ検索の対象",
      "監査ログの除外操作分類",
      "監査ログの除外操作種別",
      "監査ログの除外操作者ロール",
      "監査ログの記録範囲",
      "監査ログの除外操作者検索",
      "監査ログの除外記録範囲",
      "監査ログの記録年",
      "監査ログの除外記録年",
      "監査ログの除外対象検索",
      "監査ログの除外補足検索",
      "監査ログの対象文字数下限",
      "監査ログの対象文字数上限",
      "監査ログの補足文字数下限",
      "監査ログの補足文字数上限",
      "監査ログの複合区分",
      "監査ログの除外複合区分",
      "監査ログの記録月",
      "監査ログの除外記録月",
      "監査ログの記録曜日",
      "監査ログの除外記録曜日",
      "監査ログの操作者の有無",
      "監査ログの操作者名文字数下限",
      "監査ログの操作者名文字数上限",
      "監査ログの操作者区分",
      "監査ログの除外操作者区分",
      "監査ログの記録年月",
      "監査ログの除外記録年月",
      "監査ログの記録日",
      "監査ログの除外記録日",
      "監査ログの記録ID文字数下限",
      "監査ログの記録ID文字数上限",
      "監査ログの操作者ID文字数下限",
      "監査ログの操作者ID文字数上限",
      "監査ログの操作種別文字数下限",
      "監査ログの操作種別文字数上限",
      "監査ログの詳細区分",
      "監査ログの除外詳細区分",
      "監査ログの記録時",
      "監査ログの除外記録時",
      "監査ログの合計文字数下限",
      "監査ログの合計文字数上限",
      "監査ログの最長項目文字数下限",
      "監査ログの最長項目文字数上限",
      "監査ログの拡張区分",
      "監査ログの除外拡張区分",
      "監査ログの記録分",
      "監査ログの除外記録分",
      "監査ログの最短項目文字数下限",
      "監査ログの最短項目文字数上限",
      "監査ログの全区分",
      "監査ログの除外全区分",
      "監査ログの記録秒",
      "監査ログの除外記録秒",
      "監査ログの文字数差下限",
      "監査ログの文字数差上限",
      "監査ログの完全区分",
      "監査ログの除外完全区分",
      "監査ログの記録ミリ秒",
      "監査ログの除外記録ミリ秒",
      "監査ログの中央値項目文字数下限",
      "監査ログの中央値項目文字数上限",
      "監査ログの操作者名の単語数下限",
      "監査ログの操作者名の単語数上限",
      "監査ログの補足の単語数下限",
      "監査ログの補足の単語数上限",
    ])
      assert.ok(state.labels.includes(label), label);
    assert.equal(state.clearDisabled, true);
    assert.match(state.text, /owner only/);
  });

  it("レシピ一覧をモジュール・並び順・更新期間などで絞り込める", async () => {
    const state = await evaluate(`(() => {
      const labels = [...document.querySelectorAll("[aria-label]")]
        .map((item) => item.getAttribute("aria-label"));
      const section = document.querySelector("#saved-recipes-title")
        ?.closest("section");
      const clear = [...(section?.querySelectorAll("button") || [])]
        .find((item) => item.textContent.includes("条件をクリア"));
      return {
        labels,
        clearDisabled: clear?.disabled ?? null,
        text: section?.textContent || "",
      };
    })()`);
    for (const label of [
      "レシピ検索の対象",
      "タグで絞り込み",
      "除外タグで絞り込み",
      "使用モジュールで絞り込み",
      "作成期間のプリセット",
      "レシピの最小版",
      "説明の有無",
      "レシピの並び順",
      "更新期間のプリセット",
      "ステップ数の下限",
      "タグの有無",
      "タイムアウト設定",
      "お気に入りでないものだけ表示",
      "除外モジュールで絞り込み",
      "レシピの最小タグ数",
      "レシピの最小使用モジュール数",
      "レシピの最小タイムアウト秒",
      "レシピの作成年で絞り込み",
      "レシピの除外更新年で絞り込み",
      "レシピの最小名前文字数",
      "レシピの最小説明文字数",
      "レシピの最新版の由来で絞り込み",
      "レシピのモジュール再利用で絞り込み",
      "レシピの最小履歴件数",
      "レシピの複合区分で絞り込み",
      "レシピの除外複合区分で絞り込み",
      "レシピの作成月で絞り込み",
      "レシピの除外更新月で絞り込み",
      "レシピの最小ID文字数",
      "レシピの最小最長タグ文字数",
      "レシピの最小設定ノード数",
      "レシピの最小復元回数",
      "レシピの状態区分で絞り込み",
      "レシピの除外状態区分で絞り込み",
      "レシピの作成年月で絞り込み",
      "レシピの除外更新年月で絞り込み",
      "レシピの作成曜日で絞り込み",
      "レシピの除外更新曜日で絞り込み",
      "レシピの最小最長モジュールID文字数",
      "レシピの最小タグ合計文字数",
      "レシピの最小設定文字数",
      "レシピの詳細区分で絞り込み",
      "レシピの除外詳細区分で絞り込み",
      "レシピの作成日で絞り込み",
      "レシピの除外更新日で絞り込み",
      "レシピの最小合計文字数",
      "レシピの最小最長項目文字数",
      "レシピの拡張区分で絞り込み",
      "レシピの除外拡張区分で絞り込み",
      "レシピの作成時で絞り込み",
      "レシピの除外作成時で絞り込み",
      "レシピの更新時で絞り込み",
      "レシピの除外更新時で絞り込み",
      "レシピの最小最短項目文字数",
      "レシピの最大最短項目文字数",
      "レシピの全区分で絞り込み",
      "レシピの除外全区分で絞り込み",
      "レシピの作成分で絞り込み",
      "レシピの除外作成分で絞り込み",
      "レシピの更新分で絞り込み",
      "レシピの除外更新分で絞り込み",
      "レシピの最小文字数差",
      "レシピの最大文字数差",
      "レシピの完全区分で絞り込み",
      "レシピの除外完全区分で絞り込み",
      "レシピの作成秒で絞り込み",
      "レシピの除外作成秒で絞り込み",
      "レシピの更新秒で絞り込み",
      "レシピの除外更新秒で絞り込み",
      "レシピの最小中央値項目文字数",
      "レシピの最大中央値項目文字数",
      "レシピの名前の単語数下限",
      "レシピの名前の単語数上限",
      "レシピの説明の単語数下限",
      "レシピの説明の単語数上限",
    ])
      assert.ok(state.labels.includes(label), label);
    assert.equal(state.clearDisabled, true);
    assert.match(state.text, /recipes/);
  });

  it("コンソールエラーと失敗リクエストが無い", () => {
    assert.deepEqual(consoleErrors, []);
    assert.deepEqual(failedResponses, []);
  });
});
