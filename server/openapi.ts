// 📖 OpenAPI 仕様書
// API の公開契約。契約テスト（test/contract.mjs）が、この文書に載る
// 全操作の実在と、参照（$ref）の解決可能性を検証する。

import { systemPaths } from "./openapi/paths-system";
import { authPaths } from "./openapi/paths-auth";
import { invitationPaths } from "./openapi/paths-invitations";
import { apiKeyPaths } from "./openapi/paths-api-keys";
import { auditPaths } from "./openapi/paths-audit";
import { usagePaths } from "./openapi/paths-usage";
import { recipePaths } from "./openapi/paths-recipes";
import { versionPaths } from "./openapi/paths-versions";
import { triggerPaths } from "./openapi/paths-triggers";
import { schedulePaths } from "./openapi/paths-schedules";
import { executionPaths } from "./openapi/paths-execution";
import { openapiComponents } from "./openapi/components";

export const openapiDocument = {
  openapi: "3.1.0",
  info: {
    title: "mojuleagent API",
    version: "2.53.0",
    description:
      "Recipe runs have an overall timeout: a per-recipe timeoutMs (0 disables, 100-3600000 ms) overrides the server default MOJULE_RUN_TIMEOUT_MS (health runTimeoutMs, 0 = unlimited by default). Timeouts are recorded as failed runs with errorCode TIMEOUT, notified like other failures, fail jobs with error code TIMEOUT, and return 504 RUN_TIMEOUT on synchronous runs; manual job cancellation stays cancelled and is not recorded in run history. Runs across all entry points (synchronous, jobs, webhooks, schedules) share a concurrency limit: MOJULE_RUN_CONCURRENCY (default 4, 0 = unlimited) run at once, up to MOJULE_RUN_QUEUE_MAX (default 20, 0 = no waiting) wait in FIFO order, and further runs are rejected with 429 RUN_CONCURRENCY_LIMITED (limit and queueMax included), recorded as failed runs with errorCode CONCURRENCY_LIMIT and failing jobs with error code CONCURRENCY_LIMIT. Waiting time does not count toward the run timeout, and cancelling a waiting job stays cancelled and unrecorded. Health reports runConcurrency {limit, queueMax, active, queued}. Composable module-agent runtime API. Authentication is optional unless AUTH_REQUIRED=true. Bearer API keys carry scopes (read, run, write, admin); keys issued without scopes keep full access for compatibility, and out-of-scope requests return 403 API_KEY_SCOPE_FORBIDDEN. Keys may also carry a per-key rate limit (rateLimitPerMinute, fixed one-minute window); keys without one are unlimited, and exceeding the limit returns 429 API_KEY_RATE_LIMITED with retryAfterSeconds and a Retry-After header, in addition to the existing per-IP limits.",
  },
  servers: [{ url: "/", description: "Current mojuleagent server" }],
  tags: [
    { name: "system", description: "Health and module discovery" },
    { name: "auth", description: "Cookie sessions and invitation acceptance" },
    { name: "workspace", description: "Members, roles, and API keys" },
    { name: "recipes", description: "Recipe validation and persistence" },
    {
      name: "execution",
      description: "Synchronous, asynchronous, and historical execution",
    },
  ],
  paths: {
    ...systemPaths,
    ...authPaths,
    ...invitationPaths,
    ...apiKeyPaths,
    ...auditPaths,
    ...usagePaths,
    ...recipePaths,
    ...versionPaths,
    ...triggerPaths,
    ...schedulePaths,
    ...executionPaths,
  },
  components: openapiComponents,
} as const;
