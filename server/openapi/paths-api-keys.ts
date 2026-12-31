// 📖 OpenAPI 仕様書（API キーのパス）
// API の公開契約の一部。パス追加時は該当する分割先へ足す。

export const apiKeyPaths = {
  "/api/workspace/api-keys": {
    get: {
      tags: ["workspace"],
      security: [{ cookieSession: [] }, { bearerApiKey: [] }],
      parameters: [
        { name: "q", in: "query", schema: { type: "string" } },
        {
          name: "match",
          in: "query",
          schema: {
            type: "string",
            enum: ["all", "name", "prefix", "id", "scope"],
          },
        },
        {
          name: "scope",
          in: "query",
          schema: { $ref: "#/components/schemas/ApiKeyScope" },
        },
        {
          name: "excludeScope",
          in: "query",
          schema: { $ref: "#/components/schemas/ApiKeyScope" },
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", enum: ["active", "revoked"] },
        },
        {
          name: "rateLimit",
          in: "query",
          schema: { type: "string", enum: ["limited", "unlimited"] },
        },
        {
          name: "minRateLimit",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 10000 },
        },
        {
          name: "maxRateLimit",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 10000 },
        },
        {
          name: "hasLastUsed",
          in: "query",
          schema: { type: "boolean" },
        },
        {
          name: "lastUsedFrom",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "lastUsedTo",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "createdYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "excludeCreatedYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "minScopes",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 4 },
        },
        {
          name: "maxScopes",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 4 },
        },
        {
          name: "minNameLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxNameLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "revokedFrom",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "revokedTo",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "lifecycle",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-used",
              "active-unused",
              "revoked-used",
              "revoked-unused",
            ],
          },
        },
        {
          name: "excludeLifecycle",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-used",
              "active-unused",
              "revoked-used",
              "revoked-unused",
            ],
          },
        },
        {
          name: "access",
          in: "query",
          schema: {
            type: "string",
            enum: ["admin", "write", "run", "read"],
          },
        },
        {
          name: "excludeAccess",
          in: "query",
          schema: {
            type: "string",
            enum: ["admin", "write", "run", "read"],
          },
        },
        {
          name: "lastUsedYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "excludeLastUsedYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "revokedYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "excludeRevokedYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "category",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-limited",
              "active-unlimited",
              "revoked-limited",
              "revoked-unlimited",
            ],
          },
        },
        {
          name: "excludeCategory",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-limited",
              "active-unlimited",
              "revoked-limited",
              "revoked-unlimited",
            ],
          },
        },
        {
          name: "createdMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "excludeCreatedMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "lastUsedMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "excludeLastUsedMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "revokedMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "excludeRevokedMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "minPrefixLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxPrefixLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minIdLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxIdLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "stateCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["admin-used","admin-unused","write-used","write-unused","run-used","run-unused","read-used","read-unused"],
          },
        },
        {
          name: "excludeStateCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["admin-used","admin-unused","write-used","write-unused","run-used","run-unused","read-used","read-unused"],
          },
        },
        {
          name: "createdWeekday",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 6 },
        },
        {
          name: "excludeCreatedWeekday",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 6 },
        },
        {
          name: "createdDay",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 31 },
        },
        {
          name: "excludeCreatedDay",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 31 },
        },
        {
          name: "minTotalLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 2000 },
        },
        {
          name: "maxTotalLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 2000 },
        },
        {
          name: "minLongestLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxLongestLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minScopeLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 100 },
        },
        {
          name: "maxScopeLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 100 },
        },
        {
          name: "detailCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited","active-admin-unlimited","active-write-limited","active-write-unlimited","active-run-limited","active-run-unlimited","active-read-limited","active-read-unlimited","revoked-admin-limited","revoked-admin-unlimited","revoked-write-limited","revoked-write-unlimited","revoked-run-limited","revoked-run-unlimited","revoked-read-limited","revoked-read-unlimited"],
          },
        },
        {
          name: "excludeDetailCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited","active-admin-unlimited","active-write-limited","active-write-unlimited","active-run-limited","active-run-unlimited","active-read-limited","active-read-unlimited","revoked-admin-limited","revoked-admin-unlimited","revoked-write-limited","revoked-write-unlimited","revoked-run-limited","revoked-run-unlimited","revoked-read-limited","revoked-read-unlimited"],
          },
        },
        {
          name: "createdHour",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 23 },
        },
        {
          name: "excludeCreatedHour",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 23 },
        },
        {
          name: "minCombinedLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 3000 },
        },
        {
          name: "maxCombinedLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 3000 },
        },
        {
          name: "minShortestLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxShortestLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "extendedCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used","active-admin-limited-unused","active-admin-unlimited-used","active-admin-unlimited-unused","active-write-limited-used","active-write-limited-unused","active-write-unlimited-used","active-write-unlimited-unused","active-run-limited-used","active-run-limited-unused","active-run-unlimited-used","active-run-unlimited-unused","active-read-limited-used","active-read-limited-unused","active-read-unlimited-used","active-read-unlimited-unused","revoked-admin-limited-used","revoked-admin-limited-unused","revoked-admin-unlimited-used","revoked-admin-unlimited-unused","revoked-write-limited-used","revoked-write-limited-unused","revoked-write-unlimited-used","revoked-write-unlimited-unused","revoked-run-limited-used","revoked-run-limited-unused","revoked-run-unlimited-used","revoked-run-unlimited-unused","revoked-read-limited-used","revoked-read-limited-unused","revoked-read-unlimited-used","revoked-read-unlimited-unused"],
          },
        },
        {
          name: "excludeExtendedCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used","active-admin-limited-unused","active-admin-unlimited-used","active-admin-unlimited-unused","active-write-limited-used","active-write-limited-unused","active-write-unlimited-used","active-write-unlimited-unused","active-run-limited-used","active-run-limited-unused","active-run-unlimited-used","active-run-unlimited-unused","active-read-limited-used","active-read-limited-unused","active-read-unlimited-used","active-read-unlimited-unused","revoked-admin-limited-used","revoked-admin-limited-unused","revoked-admin-unlimited-used","revoked-admin-unlimited-unused","revoked-write-limited-used","revoked-write-limited-unused","revoked-write-unlimited-used","revoked-write-unlimited-unused","revoked-run-limited-used","revoked-run-limited-unused","revoked-run-unlimited-used","revoked-run-unlimited-unused","revoked-read-limited-used","revoked-read-limited-unused","revoked-read-unlimited-used","revoked-read-unlimited-unused"],
          },
        },
        {
          name: "createdMinute",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "excludeCreatedMinute",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "minLengthSpread",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxLengthSpread",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "fullCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used-spaced","active-admin-limited-used-compact","active-admin-limited-unused-spaced","active-admin-limited-unused-compact","active-admin-unlimited-used-spaced","active-admin-unlimited-used-compact","active-admin-unlimited-unused-spaced","active-admin-unlimited-unused-compact","active-write-limited-used-spaced","active-write-limited-used-compact","active-write-limited-unused-spaced","active-write-limited-unused-compact","active-write-unlimited-used-spaced","active-write-unlimited-used-compact","active-write-unlimited-unused-spaced","active-write-unlimited-unused-compact","active-run-limited-used-spaced","active-run-limited-used-compact","active-run-limited-unused-spaced","active-run-limited-unused-compact","active-run-unlimited-used-spaced","active-run-unlimited-used-compact","active-run-unlimited-unused-spaced","active-run-unlimited-unused-compact","active-read-limited-used-spaced","active-read-limited-used-compact","active-read-limited-unused-spaced","active-read-limited-unused-compact","active-read-unlimited-used-spaced","active-read-unlimited-used-compact","active-read-unlimited-unused-spaced","active-read-unlimited-unused-compact","revoked-admin-limited-used-spaced","revoked-admin-limited-used-compact","revoked-admin-limited-unused-spaced","revoked-admin-limited-unused-compact","revoked-admin-unlimited-used-spaced","revoked-admin-unlimited-used-compact","revoked-admin-unlimited-unused-spaced","revoked-admin-unlimited-unused-compact","revoked-write-limited-used-spaced","revoked-write-limited-used-compact","revoked-write-limited-unused-spaced","revoked-write-limited-unused-compact","revoked-write-unlimited-used-spaced","revoked-write-unlimited-used-compact","revoked-write-unlimited-unused-spaced","revoked-write-unlimited-unused-compact","revoked-run-limited-used-spaced","revoked-run-limited-used-compact","revoked-run-limited-unused-spaced","revoked-run-limited-unused-compact","revoked-run-unlimited-used-spaced","revoked-run-unlimited-used-compact","revoked-run-unlimited-unused-spaced","revoked-run-unlimited-unused-compact","revoked-read-limited-used-spaced","revoked-read-limited-used-compact","revoked-read-limited-unused-spaced","revoked-read-limited-unused-compact","revoked-read-unlimited-used-spaced","revoked-read-unlimited-used-compact","revoked-read-unlimited-unused-spaced","revoked-read-unlimited-unused-compact"],
          },
        },
        {
          name: "excludeFullCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used-spaced","active-admin-limited-used-compact","active-admin-limited-unused-spaced","active-admin-limited-unused-compact","active-admin-unlimited-used-spaced","active-admin-unlimited-used-compact","active-admin-unlimited-unused-spaced","active-admin-unlimited-unused-compact","active-write-limited-used-spaced","active-write-limited-used-compact","active-write-limited-unused-spaced","active-write-limited-unused-compact","active-write-unlimited-used-spaced","active-write-unlimited-used-compact","active-write-unlimited-unused-spaced","active-write-unlimited-unused-compact","active-run-limited-used-spaced","active-run-limited-used-compact","active-run-limited-unused-spaced","active-run-limited-unused-compact","active-run-unlimited-used-spaced","active-run-unlimited-used-compact","active-run-unlimited-unused-spaced","active-run-unlimited-unused-compact","active-read-limited-used-spaced","active-read-limited-used-compact","active-read-limited-unused-spaced","active-read-limited-unused-compact","active-read-unlimited-used-spaced","active-read-unlimited-used-compact","active-read-unlimited-unused-spaced","active-read-unlimited-unused-compact","revoked-admin-limited-used-spaced","revoked-admin-limited-used-compact","revoked-admin-limited-unused-spaced","revoked-admin-limited-unused-compact","revoked-admin-unlimited-used-spaced","revoked-admin-unlimited-used-compact","revoked-admin-unlimited-unused-spaced","revoked-admin-unlimited-unused-compact","revoked-write-limited-used-spaced","revoked-write-limited-used-compact","revoked-write-limited-unused-spaced","revoked-write-limited-unused-compact","revoked-write-unlimited-used-spaced","revoked-write-unlimited-used-compact","revoked-write-unlimited-unused-spaced","revoked-write-unlimited-unused-compact","revoked-run-limited-used-spaced","revoked-run-limited-used-compact","revoked-run-limited-unused-spaced","revoked-run-limited-unused-compact","revoked-run-unlimited-used-spaced","revoked-run-unlimited-used-compact","revoked-run-unlimited-unused-spaced","revoked-run-unlimited-unused-compact","revoked-read-limited-used-spaced","revoked-read-limited-used-compact","revoked-read-limited-unused-spaced","revoked-read-limited-unused-compact","revoked-read-unlimited-used-spaced","revoked-read-unlimited-used-compact","revoked-read-unlimited-unused-spaced","revoked-read-unlimited-unused-compact"],
          },
        },
        {
          name: "createdSecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "excludeCreatedSecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "minMedianLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxMedianLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minNameWords",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxNameWords",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "completeCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used-spaced-prefix-digit","active-admin-limited-used-spaced-prefix-nodigit","active-admin-limited-used-compact-prefix-digit","active-admin-limited-used-compact-prefix-nodigit","active-admin-limited-unused-spaced-prefix-digit","active-admin-limited-unused-spaced-prefix-nodigit","active-admin-limited-unused-compact-prefix-digit","active-admin-limited-unused-compact-prefix-nodigit","active-admin-unlimited-used-spaced-prefix-digit","active-admin-unlimited-used-spaced-prefix-nodigit","active-admin-unlimited-used-compact-prefix-digit","active-admin-unlimited-used-compact-prefix-nodigit","active-admin-unlimited-unused-spaced-prefix-digit","active-admin-unlimited-unused-spaced-prefix-nodigit","active-admin-unlimited-unused-compact-prefix-digit","active-admin-unlimited-unused-compact-prefix-nodigit","active-write-limited-used-spaced-prefix-digit","active-write-limited-used-spaced-prefix-nodigit","active-write-limited-used-compact-prefix-digit","active-write-limited-used-compact-prefix-nodigit","active-write-limited-unused-spaced-prefix-digit","active-write-limited-unused-spaced-prefix-nodigit","active-write-limited-unused-compact-prefix-digit","active-write-limited-unused-compact-prefix-nodigit","active-write-unlimited-used-spaced-prefix-digit","active-write-unlimited-used-spaced-prefix-nodigit","active-write-unlimited-used-compact-prefix-digit","active-write-unlimited-used-compact-prefix-nodigit","active-write-unlimited-unused-spaced-prefix-digit","active-write-unlimited-unused-spaced-prefix-nodigit","active-write-unlimited-unused-compact-prefix-digit","active-write-unlimited-unused-compact-prefix-nodigit","active-run-limited-used-spaced-prefix-digit","active-run-limited-used-spaced-prefix-nodigit","active-run-limited-used-compact-prefix-digit","active-run-limited-used-compact-prefix-nodigit","active-run-limited-unused-spaced-prefix-digit","active-run-limited-unused-spaced-prefix-nodigit","active-run-limited-unused-compact-prefix-digit","active-run-limited-unused-compact-prefix-nodigit","active-run-unlimited-used-spaced-prefix-digit","active-run-unlimited-used-spaced-prefix-nodigit","active-run-unlimited-used-compact-prefix-digit","active-run-unlimited-used-compact-prefix-nodigit","active-run-unlimited-unused-spaced-prefix-digit","active-run-unlimited-unused-spaced-prefix-nodigit","active-run-unlimited-unused-compact-prefix-digit","active-run-unlimited-unused-compact-prefix-nodigit","active-read-limited-used-spaced-prefix-digit","active-read-limited-used-spaced-prefix-nodigit","active-read-limited-used-compact-prefix-digit","active-read-limited-used-compact-prefix-nodigit","active-read-limited-unused-spaced-prefix-digit","active-read-limited-unused-spaced-prefix-nodigit","active-read-limited-unused-compact-prefix-digit","active-read-limited-unused-compact-prefix-nodigit","active-read-unlimited-used-spaced-prefix-digit","active-read-unlimited-used-spaced-prefix-nodigit","active-read-unlimited-used-compact-prefix-digit","active-read-unlimited-used-compact-prefix-nodigit","active-read-unlimited-unused-spaced-prefix-digit","active-read-unlimited-unused-spaced-prefix-nodigit","active-read-unlimited-unused-compact-prefix-digit","active-read-unlimited-unused-compact-prefix-nodigit","revoked-admin-limited-used-spaced-prefix-digit","revoked-admin-limited-used-spaced-prefix-nodigit","revoked-admin-limited-used-compact-prefix-digit","revoked-admin-limited-used-compact-prefix-nodigit","revoked-admin-limited-unused-spaced-prefix-digit","revoked-admin-limited-unused-spaced-prefix-nodigit","revoked-admin-limited-unused-compact-prefix-digit","revoked-admin-limited-unused-compact-prefix-nodigit","revoked-admin-unlimited-used-spaced-prefix-digit","revoked-admin-unlimited-used-spaced-prefix-nodigit","revoked-admin-unlimited-used-compact-prefix-digit","revoked-admin-unlimited-used-compact-prefix-nodigit","revoked-admin-unlimited-unused-spaced-prefix-digit","revoked-admin-unlimited-unused-spaced-prefix-nodigit","revoked-admin-unlimited-unused-compact-prefix-digit","revoked-admin-unlimited-unused-compact-prefix-nodigit","revoked-write-limited-used-spaced-prefix-digit","revoked-write-limited-used-spaced-prefix-nodigit","revoked-write-limited-used-compact-prefix-digit","revoked-write-limited-used-compact-prefix-nodigit","revoked-write-limited-unused-spaced-prefix-digit","revoked-write-limited-unused-spaced-prefix-nodigit","revoked-write-limited-unused-compact-prefix-digit","revoked-write-limited-unused-compact-prefix-nodigit","revoked-write-unlimited-used-spaced-prefix-digit","revoked-write-unlimited-used-spaced-prefix-nodigit","revoked-write-unlimited-used-compact-prefix-digit","revoked-write-unlimited-used-compact-prefix-nodigit","revoked-write-unlimited-unused-spaced-prefix-digit","revoked-write-unlimited-unused-spaced-prefix-nodigit","revoked-write-unlimited-unused-compact-prefix-digit","revoked-write-unlimited-unused-compact-prefix-nodigit","revoked-run-limited-used-spaced-prefix-digit","revoked-run-limited-used-spaced-prefix-nodigit","revoked-run-limited-used-compact-prefix-digit","revoked-run-limited-used-compact-prefix-nodigit","revoked-run-limited-unused-spaced-prefix-digit","revoked-run-limited-unused-spaced-prefix-nodigit","revoked-run-limited-unused-compact-prefix-digit","revoked-run-limited-unused-compact-prefix-nodigit","revoked-run-unlimited-used-spaced-prefix-digit","revoked-run-unlimited-used-spaced-prefix-nodigit","revoked-run-unlimited-used-compact-prefix-digit","revoked-run-unlimited-used-compact-prefix-nodigit","revoked-run-unlimited-unused-spaced-prefix-digit","revoked-run-unlimited-unused-spaced-prefix-nodigit","revoked-run-unlimited-unused-compact-prefix-digit","revoked-run-unlimited-unused-compact-prefix-nodigit","revoked-read-limited-used-spaced-prefix-digit","revoked-read-limited-used-spaced-prefix-nodigit","revoked-read-limited-used-compact-prefix-digit","revoked-read-limited-used-compact-prefix-nodigit","revoked-read-limited-unused-spaced-prefix-digit","revoked-read-limited-unused-spaced-prefix-nodigit","revoked-read-limited-unused-compact-prefix-digit","revoked-read-limited-unused-compact-prefix-nodigit","revoked-read-unlimited-used-spaced-prefix-digit","revoked-read-unlimited-used-spaced-prefix-nodigit","revoked-read-unlimited-used-compact-prefix-digit","revoked-read-unlimited-used-compact-prefix-nodigit","revoked-read-unlimited-unused-spaced-prefix-digit","revoked-read-unlimited-unused-spaced-prefix-nodigit","revoked-read-unlimited-unused-compact-prefix-digit","revoked-read-unlimited-unused-compact-prefix-nodigit"],
          },
        },
        {
          name: "excludeCompleteCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["active-admin-limited-used-spaced-prefix-digit","active-admin-limited-used-spaced-prefix-nodigit","active-admin-limited-used-compact-prefix-digit","active-admin-limited-used-compact-prefix-nodigit","active-admin-limited-unused-spaced-prefix-digit","active-admin-limited-unused-spaced-prefix-nodigit","active-admin-limited-unused-compact-prefix-digit","active-admin-limited-unused-compact-prefix-nodigit","active-admin-unlimited-used-spaced-prefix-digit","active-admin-unlimited-used-spaced-prefix-nodigit","active-admin-unlimited-used-compact-prefix-digit","active-admin-unlimited-used-compact-prefix-nodigit","active-admin-unlimited-unused-spaced-prefix-digit","active-admin-unlimited-unused-spaced-prefix-nodigit","active-admin-unlimited-unused-compact-prefix-digit","active-admin-unlimited-unused-compact-prefix-nodigit","active-write-limited-used-spaced-prefix-digit","active-write-limited-used-spaced-prefix-nodigit","active-write-limited-used-compact-prefix-digit","active-write-limited-used-compact-prefix-nodigit","active-write-limited-unused-spaced-prefix-digit","active-write-limited-unused-spaced-prefix-nodigit","active-write-limited-unused-compact-prefix-digit","active-write-limited-unused-compact-prefix-nodigit","active-write-unlimited-used-spaced-prefix-digit","active-write-unlimited-used-spaced-prefix-nodigit","active-write-unlimited-used-compact-prefix-digit","active-write-unlimited-used-compact-prefix-nodigit","active-write-unlimited-unused-spaced-prefix-digit","active-write-unlimited-unused-spaced-prefix-nodigit","active-write-unlimited-unused-compact-prefix-digit","active-write-unlimited-unused-compact-prefix-nodigit","active-run-limited-used-spaced-prefix-digit","active-run-limited-used-spaced-prefix-nodigit","active-run-limited-used-compact-prefix-digit","active-run-limited-used-compact-prefix-nodigit","active-run-limited-unused-spaced-prefix-digit","active-run-limited-unused-spaced-prefix-nodigit","active-run-limited-unused-compact-prefix-digit","active-run-limited-unused-compact-prefix-nodigit","active-run-unlimited-used-spaced-prefix-digit","active-run-unlimited-used-spaced-prefix-nodigit","active-run-unlimited-used-compact-prefix-digit","active-run-unlimited-used-compact-prefix-nodigit","active-run-unlimited-unused-spaced-prefix-digit","active-run-unlimited-unused-spaced-prefix-nodigit","active-run-unlimited-unused-compact-prefix-digit","active-run-unlimited-unused-compact-prefix-nodigit","active-read-limited-used-spaced-prefix-digit","active-read-limited-used-spaced-prefix-nodigit","active-read-limited-used-compact-prefix-digit","active-read-limited-used-compact-prefix-nodigit","active-read-limited-unused-spaced-prefix-digit","active-read-limited-unused-spaced-prefix-nodigit","active-read-limited-unused-compact-prefix-digit","active-read-limited-unused-compact-prefix-nodigit","active-read-unlimited-used-spaced-prefix-digit","active-read-unlimited-used-spaced-prefix-nodigit","active-read-unlimited-used-compact-prefix-digit","active-read-unlimited-used-compact-prefix-nodigit","active-read-unlimited-unused-spaced-prefix-digit","active-read-unlimited-unused-spaced-prefix-nodigit","active-read-unlimited-unused-compact-prefix-digit","active-read-unlimited-unused-compact-prefix-nodigit","revoked-admin-limited-used-spaced-prefix-digit","revoked-admin-limited-used-spaced-prefix-nodigit","revoked-admin-limited-used-compact-prefix-digit","revoked-admin-limited-used-compact-prefix-nodigit","revoked-admin-limited-unused-spaced-prefix-digit","revoked-admin-limited-unused-spaced-prefix-nodigit","revoked-admin-limited-unused-compact-prefix-digit","revoked-admin-limited-unused-compact-prefix-nodigit","revoked-admin-unlimited-used-spaced-prefix-digit","revoked-admin-unlimited-used-spaced-prefix-nodigit","revoked-admin-unlimited-used-compact-prefix-digit","revoked-admin-unlimited-used-compact-prefix-nodigit","revoked-admin-unlimited-unused-spaced-prefix-digit","revoked-admin-unlimited-unused-spaced-prefix-nodigit","revoked-admin-unlimited-unused-compact-prefix-digit","revoked-admin-unlimited-unused-compact-prefix-nodigit","revoked-write-limited-used-spaced-prefix-digit","revoked-write-limited-used-spaced-prefix-nodigit","revoked-write-limited-used-compact-prefix-digit","revoked-write-limited-used-compact-prefix-nodigit","revoked-write-limited-unused-spaced-prefix-digit","revoked-write-limited-unused-spaced-prefix-nodigit","revoked-write-limited-unused-compact-prefix-digit","revoked-write-limited-unused-compact-prefix-nodigit","revoked-write-unlimited-used-spaced-prefix-digit","revoked-write-unlimited-used-spaced-prefix-nodigit","revoked-write-unlimited-used-compact-prefix-digit","revoked-write-unlimited-used-compact-prefix-nodigit","revoked-write-unlimited-unused-spaced-prefix-digit","revoked-write-unlimited-unused-spaced-prefix-nodigit","revoked-write-unlimited-unused-compact-prefix-digit","revoked-write-unlimited-unused-compact-prefix-nodigit","revoked-run-limited-used-spaced-prefix-digit","revoked-run-limited-used-spaced-prefix-nodigit","revoked-run-limited-used-compact-prefix-digit","revoked-run-limited-used-compact-prefix-nodigit","revoked-run-limited-unused-spaced-prefix-digit","revoked-run-limited-unused-spaced-prefix-nodigit","revoked-run-limited-unused-compact-prefix-digit","revoked-run-limited-unused-compact-prefix-nodigit","revoked-run-unlimited-used-spaced-prefix-digit","revoked-run-unlimited-used-spaced-prefix-nodigit","revoked-run-unlimited-used-compact-prefix-digit","revoked-run-unlimited-used-compact-prefix-nodigit","revoked-run-unlimited-unused-spaced-prefix-digit","revoked-run-unlimited-unused-spaced-prefix-nodigit","revoked-run-unlimited-unused-compact-prefix-digit","revoked-run-unlimited-unused-compact-prefix-nodigit","revoked-read-limited-used-spaced-prefix-digit","revoked-read-limited-used-spaced-prefix-nodigit","revoked-read-limited-used-compact-prefix-digit","revoked-read-limited-used-compact-prefix-nodigit","revoked-read-limited-unused-spaced-prefix-digit","revoked-read-limited-unused-spaced-prefix-nodigit","revoked-read-limited-unused-compact-prefix-digit","revoked-read-limited-unused-compact-prefix-nodigit","revoked-read-unlimited-used-spaced-prefix-digit","revoked-read-unlimited-used-spaced-prefix-nodigit","revoked-read-unlimited-used-compact-prefix-digit","revoked-read-unlimited-used-compact-prefix-nodigit","revoked-read-unlimited-unused-spaced-prefix-digit","revoked-read-unlimited-unused-spaced-prefix-nodigit","revoked-read-unlimited-unused-compact-prefix-digit","revoked-read-unlimited-unused-compact-prefix-nodigit"],
          },
        },
        {
          name: "createdMillisecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 999 },
        },
        {
          name: "excludeCreatedMillisecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 999 },
        },
        {
          name: "prefixSuffixLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "excludePrefixSuffixLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minPrefixSegments",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxPrefixSegments",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minCombinedWords",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxCombinedWords",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minNameLongestWordLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxNameLongestWordLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "sort",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "created-asc",
              "created-desc",
              "relevance",
              "name-asc",
              "name-desc",
              "last-used-desc",
              "last-used-asc",
              "rate-limit-asc",
              "rate-limit-desc",
              "scopes-asc",
              "scopes-desc",
              "prefix-asc",
              "prefix-desc",
              "name-length-asc",
              "name-length-desc",
              "revoked-first",
              "active-first",
              "id-asc",
              "id-desc",
              "revoked-desc",
              "revoked-asc",
              "lifecycle",
              "access-desc",
              "access-asc",
              "lifecycle-desc",
              "category",
              "category-desc",
              "created-month-asc",
              "created-month-desc",
              "prefix-length-asc",
              "prefix-length-desc",
              "id-length-asc",
              "id-length-desc",
              "state-category",
              "state-category-desc",
              "created-weekday-asc",
              "created-weekday-desc",
              "created-day-asc",
              "created-day-desc",
              "total-length-asc",
              "total-length-desc",
              "longest-length-asc",
              "longest-length-desc",
              "scope-length-asc",
              "scope-length-desc",
              "detail-category",
              "detail-category-desc",
              "created-hour-asc",
              "created-hour-desc",
              "combined-length-asc",
              "combined-length-desc",
              "shortest-length-asc",
              "shortest-length-desc",
              "extended-category",
              "extended-category-desc",
              "created-minute-asc",
              "created-minute-desc",
              "length-spread-asc",
              "length-spread-desc",
              "full-category",
              "full-category-desc",
              "created-second-asc",
              "created-second-desc",
              "median-length-asc",
              "median-length-desc",
              "name-words-asc",
              "name-words-desc",
              "complete-category",
              "complete-category-desc",
              "created-millisecond-asc",
              "created-millisecond-desc",
              "prefix-suffix-length-asc",
              "prefix-suffix-length-desc",
              "prefix-segments-asc",
              "prefix-segments-desc",
              "combined-words-asc",
              "combined-words-desc",
              "name-longest-word-asc",
              "name-longest-word-desc",
            ],
          },
        },
        {
          name: "createdFrom",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "createdTo",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "limit",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 1000 },
        },
        {
          name: "offset",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 10000 },
        },
      ],
      responses: {
        "200": {
          description:
            "API key metadata including scopes and rateLimitPerMinute (owner only; a Bearer API key needs the admin scope), optionally filtered by keyword (multiple terms, quoted phrases, and -term exclusion, with a selectable match target), scope, excluded scope, status, rate-limit presence and value range, usage presence, last-used period, created year and excluded created year (UTC), scope-count range, name-length range, revoked period, lifecycle (status combined with usage) and excluded lifecycle, access level (strongest granted scope) and excluded access level, last-used year and excluded last-used year, revoked year and excluded revoked year (UTC), category (status combined with rate-limit presence) and excluded category, created month and excluded created month, last-used month and excluded last-used month, revoked month and excluded revoked month (UTC, YYYY-MM), prefix-length and ID-length ranges, state category (access level combined with usage) and excluded state category, created weekday and excluded created weekday, created day and excluded created day (UTC), combined name-and-prefix length, longest-field (name, prefix, or ID) length, total scope-name length, detail category (status combined with access level and rate-limit presence) and excluded detail category, created hour and excluded created hour (UTC), combined name, prefix, and ID length and shortest-field length ranges, extended category (detail category combined with usage) and excluded extended category, created minute and excluded created minute (UTC), longest-to-shortest field length spread range, full category (extended category combined with name spacing) and excluded full category, created second and excluded created second (UTC), median-field (name, prefix, or ID) length range, name word count range, complete category (full category combined with prefix digit presence) and excluded complete category, created millisecond and excluded created millisecond (UTC), prefix suffix length and excluded prefix suffix length, prefix segment count range, combined name-and-prefix word count range, and longest name word length range, and created period and sorted (default is created ascending; relevance, rate-limit, scope-count, prefix, name-length, revoked/active-first, ID, revoked-date, lifecycle, access-level, category, created-month, prefix-length, ID-length, state-category, created-weekday, created-day, combined-length, longest-field-length, total-scope-name-length, detail-category, created-hour, combined-length-including-ID, shortest-field-length, extended-category, created-minute, length-spread, full-category, created-second, median-field-length, name-word-count, complete-category, created-millisecond, prefix-suffix-length, prefix-segment-count, combined-word-count, and longest-name-word-length orders are also available, with unlimited, unused, and unrevoked keys last in their orders), with total, totalAll, and per-scope, per-status, per-rate-limit, per-usage, per-created-year, per-lifecycle, per-access-level, per-last-used-year, per-revoked-year, per-category, per-created-month, per-last-used-month, per-revoked-month, per-state-category, per-created-weekday, per-created-day, per-detail-category, per-created-hour, per-extended-category, per-created-minute, per-full-category, per-created-second, per-complete-category, per-created-millisecond, and per-prefix-suffix-length counts computed before filtering. Keys issued before scopes existed report all scopes, and keys without a rate limit report rateLimitPerMinute as null. Secret key values are never included.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "keys",
                  "total",
                  "totalAll",
                  "scopes",
                  "statuses",
                  "rateLimits",
                  "usages",
                  "years",
                  "lifecycles",
                  "accesses",
                  "lastUsedYears",
                  "revokedYears",
                  "categories",
                  "createdMonths",
                  "lastUsedMonths",
                  "revokedMonths",
                  "stateCategories",
                  "createdWeekdays",
                  "createdDays",
                  "detailCategories",
                  "createdHours",
                  "extendedCategories",
                  "createdMinutes",
                  "fullCategories",
                  "createdSeconds",
                  "completeCategories",
                  "createdMilliseconds",
                  "prefixSuffixLengths",
                ],
                properties: {
                  keys: {
                    type: "array",
                    items: { $ref: "#/components/schemas/ApiKey" },
                  },
                  total: { type: "integer", minimum: 0 },
                  totalAll: { type: "integer", minimum: 0 },
                  scopes: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["scope", "count"],
                      properties: {
                        scope: {
                          $ref: "#/components/schemas/ApiKeyScope",
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  statuses: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["status", "count"],
                      properties: {
                        status: {
                          type: "string",
                          enum: ["active", "revoked"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  rateLimits: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["rateLimit", "count"],
                      properties: {
                        rateLimit: {
                          type: "string",
                          enum: ["limited", "unlimited"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  usages: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["usage", "count"],
                      properties: {
                        usage: {
                          type: "string",
                          enum: ["used", "unused"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  years: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["year", "count"],
                      properties: {
                        year: { type: "integer" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  lifecycles: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["lifecycle", "count"],
                      properties: {
                        lifecycle: {
                          type: "string",
                          enum: [
                            "active-used",
                            "active-unused",
                            "revoked-used",
                            "revoked-unused",
                          ],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  accesses: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["access", "count"],
                      properties: {
                        access: {
                          type: "string",
                          enum: ["admin", "write", "run", "read"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  lastUsedYears: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["year", "count"],
                      properties: {
                        year: { type: "integer" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  revokedYears: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["year", "count"],
                      properties: {
                        year: { type: "integer" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  categories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: [
                            "active-limited",
                            "active-unlimited",
                            "revoked-limited",
                            "revoked-unlimited",
                          ],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdMonths: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["month", "count"],
                      properties: {
                        month: { type: "string" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  lastUsedMonths: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["month", "count"],
                      properties: {
                        month: { type: "string" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  revokedMonths: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["month", "count"],
                      properties: {
                        month: { type: "string" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  stateCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["admin-used","admin-unused","write-used","write-unused","run-used","run-unused","read-used","read-unused"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdWeekdays: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["weekday", "count"],
                      properties: {
                        weekday: { type: "integer", minimum: 0, maximum: 6 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdDays: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["day", "count"],
                      properties: {
                        day: { type: "integer", minimum: 1, maximum: 31 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  detailCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["active-admin-limited","active-admin-unlimited","active-write-limited","active-write-unlimited","active-run-limited","active-run-unlimited","active-read-limited","active-read-unlimited","revoked-admin-limited","revoked-admin-unlimited","revoked-write-limited","revoked-write-unlimited","revoked-run-limited","revoked-run-unlimited","revoked-read-limited","revoked-read-unlimited"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdHours: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["hour", "count"],
                      properties: {
                        hour: { type: "integer", minimum: 0, maximum: 23 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  extendedCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["active-admin-limited-used","active-admin-limited-unused","active-admin-unlimited-used","active-admin-unlimited-unused","active-write-limited-used","active-write-limited-unused","active-write-unlimited-used","active-write-unlimited-unused","active-run-limited-used","active-run-limited-unused","active-run-unlimited-used","active-run-unlimited-unused","active-read-limited-used","active-read-limited-unused","active-read-unlimited-used","active-read-unlimited-unused","revoked-admin-limited-used","revoked-admin-limited-unused","revoked-admin-unlimited-used","revoked-admin-unlimited-unused","revoked-write-limited-used","revoked-write-limited-unused","revoked-write-unlimited-used","revoked-write-unlimited-unused","revoked-run-limited-used","revoked-run-limited-unused","revoked-run-unlimited-used","revoked-run-unlimited-unused","revoked-read-limited-used","revoked-read-limited-unused","revoked-read-unlimited-used","revoked-read-unlimited-unused"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdMinutes: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["minute", "count"],
                      properties: {
                        minute: { type: "integer", minimum: 0, maximum: 59 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  fullCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["active-admin-limited-used-spaced","active-admin-limited-used-compact","active-admin-limited-unused-spaced","active-admin-limited-unused-compact","active-admin-unlimited-used-spaced","active-admin-unlimited-used-compact","active-admin-unlimited-unused-spaced","active-admin-unlimited-unused-compact","active-write-limited-used-spaced","active-write-limited-used-compact","active-write-limited-unused-spaced","active-write-limited-unused-compact","active-write-unlimited-used-spaced","active-write-unlimited-used-compact","active-write-unlimited-unused-spaced","active-write-unlimited-unused-compact","active-run-limited-used-spaced","active-run-limited-used-compact","active-run-limited-unused-spaced","active-run-limited-unused-compact","active-run-unlimited-used-spaced","active-run-unlimited-used-compact","active-run-unlimited-unused-spaced","active-run-unlimited-unused-compact","active-read-limited-used-spaced","active-read-limited-used-compact","active-read-limited-unused-spaced","active-read-limited-unused-compact","active-read-unlimited-used-spaced","active-read-unlimited-used-compact","active-read-unlimited-unused-spaced","active-read-unlimited-unused-compact","revoked-admin-limited-used-spaced","revoked-admin-limited-used-compact","revoked-admin-limited-unused-spaced","revoked-admin-limited-unused-compact","revoked-admin-unlimited-used-spaced","revoked-admin-unlimited-used-compact","revoked-admin-unlimited-unused-spaced","revoked-admin-unlimited-unused-compact","revoked-write-limited-used-spaced","revoked-write-limited-used-compact","revoked-write-limited-unused-spaced","revoked-write-limited-unused-compact","revoked-write-unlimited-used-spaced","revoked-write-unlimited-used-compact","revoked-write-unlimited-unused-spaced","revoked-write-unlimited-unused-compact","revoked-run-limited-used-spaced","revoked-run-limited-used-compact","revoked-run-limited-unused-spaced","revoked-run-limited-unused-compact","revoked-run-unlimited-used-spaced","revoked-run-unlimited-used-compact","revoked-run-unlimited-unused-spaced","revoked-run-unlimited-unused-compact","revoked-read-limited-used-spaced","revoked-read-limited-used-compact","revoked-read-limited-unused-spaced","revoked-read-limited-unused-compact","revoked-read-unlimited-used-spaced","revoked-read-unlimited-used-compact","revoked-read-unlimited-unused-spaced","revoked-read-unlimited-unused-compact"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdSeconds: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["second", "count"],
                      properties: {
                        second: { type: "integer", minimum: 0, maximum: 59 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  completeCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: { type: "string" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdMilliseconds: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["millisecond", "count"],
                      properties: {
                        millisecond: {
                          type: "integer",
                          minimum: 0,
                          maximum: 999,
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  prefixSuffixLengths: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["prefixSuffixLength", "count"],
                      properties: {
                        prefixSuffixLength: {
                          type: "integer",
                          minimum: 0,
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        "400": { description: "Invalid filter query" },
        "403": { $ref: "#/components/responses/Forbidden" },
      },
    },
    post: {
      tags: ["workspace"],
      security: [{ cookieSession: [] }, { bearerApiKey: [] }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ApiKeyCreate" },
          },
        },
      },
      responses: {
        "201": {
          description:
            "API key issued; raw token shown once. Omitting scopes issues a full-access key for compatibility; run/write imply read and admin implies all scopes. Omitting rateLimitPerMinute issues a key without a per-key rate limit.",
        },
        "403": { $ref: "#/components/responses/Forbidden" },
      },
    },
  },
  "/api/workspace/api-keys/{id}": {
    delete: {
      tags: ["workspace"],
      security: [{ cookieSession: [] }, { bearerApiKey: [] }],
      parameters: [{ $ref: "#/components/parameters/Id" }],
      responses: {
        "200": { description: "API key revoked" },
        "403": { $ref: "#/components/responses/Forbidden" },
      },
    },
  },
};
