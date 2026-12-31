// 📖 OpenAPI 仕様書（components）
// セキュリティ方式・共通パラメータ・共通応答と、分割したスキーマ群。

import { coreSchemas } from "./schemas-core";
import { auditUsageSchemas } from "./schemas-audit-usage";
import { retentionSchemas } from "./schemas-retention";

export const openapiComponents = {
  securitySchemes: {
    cookieSession: { type: "apiKey", in: "cookie", name: "mojule_session" },
    bearerApiKey: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "mojuleagent API key",
      description:
        "API key with scopes (read, run, write, admin) and an optional per-key rate limit. Out-of-scope requests return 403 API_KEY_SCOPE_FORBIDDEN; exceeding the key rate limit returns 429 API_KEY_RATE_LIMITED with retryAfterSeconds and Retry-After.",
    },
    bearerTriggerToken: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "mojuleagent webhook trigger token",
    },
    triggerTokenHeader: {
      type: "apiKey",
      in: "header",
      name: "x-mojule-trigger-token",
    },
  },
  parameters: {
    Id: {
      name: "id",
      in: "path",
      required: true,
      schema: { type: "string" },
    },
  },
  responses: {
    Unauthorized: { description: "Authentication required" },
    Forbidden: { description: "Insufficient role" },
    NotFound: { description: "Resource not found" },
    Conflict: { description: "Resource conflict" },
  },
  schemas: {
    ...coreSchemas,
    ...auditUsageSchemas,
    ...retentionSchemas,
  },
};
