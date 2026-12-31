// 🧪 分割した画面・辞書・仕様書のソース読み込み
// 静的テストが従来どおり全体を 1 つの文字列として検証できるよう、
// 分割先ファイルを元の並び順で連結して返す。

import { readFileSync } from "node:fs";
import path from "node:path";

function readAll(root, files) {
  return files
    .map((file) => readFileSync(path.join(root, file), "utf8"))
    .join("\n");
}

// 🖥️ レシピ編集画面（骨組み・型・状態・パネル）。
export function readAppSource(root) {
  return readAll(root, [
    "client/src/App.tsx",
    "client/src/app-model.ts",
    "client/src/app-view.ts",
    "client/src/app-sections/header.tsx",
    "client/src/app-sections/workspace.tsx",
    "client/src/app-sections/run-history.tsx",
    "client/src/app-sections/job-history.tsx",
    "client/src/app-sections/saved-recipes.tsx",
    "client/src/app-sections/version-history.tsx",
    "client/src/app-sections/webhook-triggers.tsx",
    "client/src/app-sections/schedules.tsx",
    "client/src/app-sections/api-keys.tsx",
    "client/src/app-sections/sessions.tsx",
    "client/src/app-sections/members.tsx",
    "client/src/app-sections/invitations.tsx",
    "client/src/app-sections/backup-usage.tsx",
    "client/src/app-sections/audit-log.tsx",
    "client/src/app-sections/marketplace.tsx",
  ]);
}

// 🌐 表示言語の辞書（入口・分割した辞書群）。
export function readI18nSource(root) {
  return readAll(root, [
    "client/src/i18n.ts",
    "client/src/i18n/common.ts",
    "client/src/i18n/history.ts",
    "client/src/i18n/saved.ts",
    "client/src/i18n/workspace.ts",
    "client/src/i18n/audit.ts",
    "client/src/i18n/status.ts",
  ]);
}

// 📖 OpenAPI 仕様書（入口・検索条件・パス群・components）。
export function readOpenapiSource(root) {
  return readAll(root, [
    "server/openapi.ts",
    "server/openapi/run-parameters.ts",
    "server/openapi/paths-system.ts",
    "server/openapi/paths-auth.ts",
    "server/openapi/paths-invitations.ts",
    "server/openapi/paths-api-keys.ts",
    "server/openapi/paths-audit.ts",
    "server/openapi/paths-usage.ts",
    "server/openapi/paths-recipes.ts",
    "server/openapi/paths-versions.ts",
    "server/openapi/paths-triggers.ts",
    "server/openapi/paths-schedules.ts",
    "server/openapi/paths-execution.ts",
    "server/openapi/components.ts",
    "server/openapi/schemas-core.ts",
    "server/openapi/schemas-audit-usage.ts",
    "server/openapi/schemas-retention.ts",
  ]);
}
