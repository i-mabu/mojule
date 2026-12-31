// 📖 OpenAPI 仕様書（招待・メンバー個別のパス）
// API の公開契約の一部。パス追加時は該当する分割先へ足す。

export const invitationPaths = {
  "/api/workspace/invitations": {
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
            enum: ["all", "name", "email", "domain", "role", "status"],
          },
        },
        {
          name: "role",
          in: "query",
          schema: { type: "string", enum: ["editor", "viewer"] },
        },
        {
          name: "excludeRole",
          in: "query",
          schema: { type: "string", enum: ["editor", "viewer"] },
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", enum: ["active", "expired"] },
        },
        {
          name: "excludeStatus",
          in: "query",
          schema: { type: "string", enum: ["active", "expired"] },
        },
        { name: "domain", in: "query", schema: { type: "string" } },
        { name: "excludeDomain", in: "query", schema: { type: "string" } },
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
          name: "lifecycle",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "editor-active",
              "viewer-active",
              "editor-expired",
              "viewer-expired",
            ],
          },
        },
        {
          name: "excludeLifecycle",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "editor-active",
              "viewer-active",
              "editor-expired",
              "viewer-expired",
            ],
          },
        },
        {
          name: "expiresYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "excludeExpiresYear",
          in: "query",
          schema: { type: "integer", minimum: 1900, maximum: 9999 },
        },
        {
          name: "minEmailLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxEmailLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minValidityDays",
          in: "query",
          schema: { type: "number", minimum: 0, maximum: 36500 },
        },
        {
          name: "maxValidityDays",
          in: "query",
          schema: { type: "number", minimum: 0, maximum: 36500 },
        },
        {
          name: "hasCreated",
          in: "query",
          schema: { type: "boolean" },
        },
        {
          name: "category",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-recorded",
              "active-missing",
              "expired-recorded",
              "expired-missing",
            ],
          },
        },
        {
          name: "excludeCategory",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "active-recorded",
              "active-missing",
              "expired-recorded",
              "expired-missing",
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
          name: "expiresMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "excludeExpiresMonth",
          in: "query",
          schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
        },
        {
          name: "minLocalLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxLocalLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minDomainLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxDomainLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "stateCategory",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "editor-active-recorded",
              "viewer-active-recorded",
              "editor-active-missing",
              "viewer-active-missing",
              "editor-expired-recorded",
              "viewer-expired-recorded",
              "editor-expired-missing",
              "viewer-expired-missing",
            ],
          },
        },
        {
          name: "excludeStateCategory",
          in: "query",
          schema: {
            type: "string",
            enum: [
              "editor-active-recorded",
              "viewer-active-recorded",
              "editor-active-missing",
              "viewer-active-missing",
              "editor-expired-recorded",
              "viewer-expired-recorded",
              "editor-expired-missing",
              "viewer-expired-missing",
            ],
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
          name: "expiresWeekday",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 6 },
        },
        {
          name: "excludeExpiresWeekday",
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
          name: "expiresDay",
          in: "query",
          schema: { type: "integer", minimum: 1, maximum: 31 },
        },
        {
          name: "excludeExpiresDay",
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
          name: "minDomainLabels",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 100 },
        },
        {
          name: "maxDomainLabels",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 100 },
        },
        {
          name: "detailCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["editor-active-recorded-multi","editor-active-recorded-single","viewer-active-recorded-multi","viewer-active-recorded-single","editor-active-missing-multi","editor-active-missing-single","viewer-active-missing-multi","viewer-active-missing-single","editor-expired-recorded-multi","editor-expired-recorded-single","viewer-expired-recorded-multi","viewer-expired-recorded-single","editor-expired-missing-multi","editor-expired-missing-single","viewer-expired-missing-multi","viewer-expired-missing-single"],
          },
        },
        {
          name: "excludeDetailCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["editor-active-recorded-multi","editor-active-recorded-single","viewer-active-recorded-multi","viewer-active-recorded-single","editor-active-missing-multi","editor-active-missing-single","viewer-active-missing-multi","viewer-active-missing-single","editor-expired-recorded-multi","editor-expired-recorded-single","viewer-expired-recorded-multi","viewer-expired-recorded-single","editor-expired-missing-multi","editor-expired-missing-single","viewer-expired-missing-multi","viewer-expired-missing-single"],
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
          name: "expiresHour",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 23 },
        },
        {
          name: "excludeExpiresHour",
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
            enum: ["editor-active-recorded-multi-spaced","editor-active-recorded-multi-compact","editor-active-recorded-single-spaced","editor-active-recorded-single-compact","viewer-active-recorded-multi-spaced","viewer-active-recorded-multi-compact","viewer-active-recorded-single-spaced","viewer-active-recorded-single-compact","editor-active-missing-multi-spaced","editor-active-missing-multi-compact","editor-active-missing-single-spaced","editor-active-missing-single-compact","viewer-active-missing-multi-spaced","viewer-active-missing-multi-compact","viewer-active-missing-single-spaced","viewer-active-missing-single-compact","editor-expired-recorded-multi-spaced","editor-expired-recorded-multi-compact","editor-expired-recorded-single-spaced","editor-expired-recorded-single-compact","viewer-expired-recorded-multi-spaced","viewer-expired-recorded-multi-compact","viewer-expired-recorded-single-spaced","viewer-expired-recorded-single-compact","editor-expired-missing-multi-spaced","editor-expired-missing-multi-compact","editor-expired-missing-single-spaced","editor-expired-missing-single-compact","viewer-expired-missing-multi-spaced","viewer-expired-missing-multi-compact","viewer-expired-missing-single-spaced","viewer-expired-missing-single-compact"],
          },
        },
        {
          name: "excludeExtendedCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["editor-active-recorded-multi-spaced","editor-active-recorded-multi-compact","editor-active-recorded-single-spaced","editor-active-recorded-single-compact","viewer-active-recorded-multi-spaced","viewer-active-recorded-multi-compact","viewer-active-recorded-single-spaced","viewer-active-recorded-single-compact","editor-active-missing-multi-spaced","editor-active-missing-multi-compact","editor-active-missing-single-spaced","editor-active-missing-single-compact","viewer-active-missing-multi-spaced","viewer-active-missing-multi-compact","viewer-active-missing-single-spaced","viewer-active-missing-single-compact","editor-expired-recorded-multi-spaced","editor-expired-recorded-multi-compact","editor-expired-recorded-single-spaced","editor-expired-recorded-single-compact","viewer-expired-recorded-multi-spaced","viewer-expired-recorded-multi-compact","viewer-expired-recorded-single-spaced","viewer-expired-recorded-single-compact","editor-expired-missing-multi-spaced","editor-expired-missing-multi-compact","editor-expired-missing-single-spaced","editor-expired-missing-single-compact","viewer-expired-missing-multi-spaced","viewer-expired-missing-multi-compact","viewer-expired-missing-single-spaced","viewer-expired-missing-single-compact"],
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
          name: "expiresMinute",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "excludeExpiresMinute",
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
            enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
          },
        },
        {
          name: "excludeFullCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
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
          name: "expiresSecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 59 },
        },
        {
          name: "excludeExpiresSecond",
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
            enum: ["editor-active-recorded-multi-spaced-dotted-domain-digit","editor-active-recorded-multi-spaced-dotted-domain-nodigit","editor-active-recorded-multi-spaced-plain-domain-digit","editor-active-recorded-multi-spaced-plain-domain-nodigit","editor-active-recorded-multi-compact-dotted-domain-digit","editor-active-recorded-multi-compact-dotted-domain-nodigit","editor-active-recorded-multi-compact-plain-domain-digit","editor-active-recorded-multi-compact-plain-domain-nodigit","editor-active-recorded-single-spaced-dotted-domain-digit","editor-active-recorded-single-spaced-dotted-domain-nodigit","editor-active-recorded-single-spaced-plain-domain-digit","editor-active-recorded-single-spaced-plain-domain-nodigit","editor-active-recorded-single-compact-dotted-domain-digit","editor-active-recorded-single-compact-dotted-domain-nodigit","editor-active-recorded-single-compact-plain-domain-digit","editor-active-recorded-single-compact-plain-domain-nodigit","viewer-active-recorded-multi-spaced-dotted-domain-digit","viewer-active-recorded-multi-spaced-dotted-domain-nodigit","viewer-active-recorded-multi-spaced-plain-domain-digit","viewer-active-recorded-multi-spaced-plain-domain-nodigit","viewer-active-recorded-multi-compact-dotted-domain-digit","viewer-active-recorded-multi-compact-dotted-domain-nodigit","viewer-active-recorded-multi-compact-plain-domain-digit","viewer-active-recorded-multi-compact-plain-domain-nodigit","viewer-active-recorded-single-spaced-dotted-domain-digit","viewer-active-recorded-single-spaced-dotted-domain-nodigit","viewer-active-recorded-single-spaced-plain-domain-digit","viewer-active-recorded-single-spaced-plain-domain-nodigit","viewer-active-recorded-single-compact-dotted-domain-digit","viewer-active-recorded-single-compact-dotted-domain-nodigit","viewer-active-recorded-single-compact-plain-domain-digit","viewer-active-recorded-single-compact-plain-domain-nodigit","editor-active-missing-multi-spaced-dotted-domain-digit","editor-active-missing-multi-spaced-dotted-domain-nodigit","editor-active-missing-multi-spaced-plain-domain-digit","editor-active-missing-multi-spaced-plain-domain-nodigit","editor-active-missing-multi-compact-dotted-domain-digit","editor-active-missing-multi-compact-dotted-domain-nodigit","editor-active-missing-multi-compact-plain-domain-digit","editor-active-missing-multi-compact-plain-domain-nodigit","editor-active-missing-single-spaced-dotted-domain-digit","editor-active-missing-single-spaced-dotted-domain-nodigit","editor-active-missing-single-spaced-plain-domain-digit","editor-active-missing-single-spaced-plain-domain-nodigit","editor-active-missing-single-compact-dotted-domain-digit","editor-active-missing-single-compact-dotted-domain-nodigit","editor-active-missing-single-compact-plain-domain-digit","editor-active-missing-single-compact-plain-domain-nodigit","viewer-active-missing-multi-spaced-dotted-domain-digit","viewer-active-missing-multi-spaced-dotted-domain-nodigit","viewer-active-missing-multi-spaced-plain-domain-digit","viewer-active-missing-multi-spaced-plain-domain-nodigit","viewer-active-missing-multi-compact-dotted-domain-digit","viewer-active-missing-multi-compact-dotted-domain-nodigit","viewer-active-missing-multi-compact-plain-domain-digit","viewer-active-missing-multi-compact-plain-domain-nodigit","viewer-active-missing-single-spaced-dotted-domain-digit","viewer-active-missing-single-spaced-dotted-domain-nodigit","viewer-active-missing-single-spaced-plain-domain-digit","viewer-active-missing-single-spaced-plain-domain-nodigit","viewer-active-missing-single-compact-dotted-domain-digit","viewer-active-missing-single-compact-dotted-domain-nodigit","viewer-active-missing-single-compact-plain-domain-digit","viewer-active-missing-single-compact-plain-domain-nodigit","editor-expired-recorded-multi-spaced-dotted-domain-digit","editor-expired-recorded-multi-spaced-dotted-domain-nodigit","editor-expired-recorded-multi-spaced-plain-domain-digit","editor-expired-recorded-multi-spaced-plain-domain-nodigit","editor-expired-recorded-multi-compact-dotted-domain-digit","editor-expired-recorded-multi-compact-dotted-domain-nodigit","editor-expired-recorded-multi-compact-plain-domain-digit","editor-expired-recorded-multi-compact-plain-domain-nodigit","editor-expired-recorded-single-spaced-dotted-domain-digit","editor-expired-recorded-single-spaced-dotted-domain-nodigit","editor-expired-recorded-single-spaced-plain-domain-digit","editor-expired-recorded-single-spaced-plain-domain-nodigit","editor-expired-recorded-single-compact-dotted-domain-digit","editor-expired-recorded-single-compact-dotted-domain-nodigit","editor-expired-recorded-single-compact-plain-domain-digit","editor-expired-recorded-single-compact-plain-domain-nodigit","viewer-expired-recorded-multi-spaced-dotted-domain-digit","viewer-expired-recorded-multi-spaced-dotted-domain-nodigit","viewer-expired-recorded-multi-spaced-plain-domain-digit","viewer-expired-recorded-multi-spaced-plain-domain-nodigit","viewer-expired-recorded-multi-compact-dotted-domain-digit","viewer-expired-recorded-multi-compact-dotted-domain-nodigit","viewer-expired-recorded-multi-compact-plain-domain-digit","viewer-expired-recorded-multi-compact-plain-domain-nodigit","viewer-expired-recorded-single-spaced-dotted-domain-digit","viewer-expired-recorded-single-spaced-dotted-domain-nodigit","viewer-expired-recorded-single-spaced-plain-domain-digit","viewer-expired-recorded-single-spaced-plain-domain-nodigit","viewer-expired-recorded-single-compact-dotted-domain-digit","viewer-expired-recorded-single-compact-dotted-domain-nodigit","viewer-expired-recorded-single-compact-plain-domain-digit","viewer-expired-recorded-single-compact-plain-domain-nodigit","editor-expired-missing-multi-spaced-dotted-domain-digit","editor-expired-missing-multi-spaced-dotted-domain-nodigit","editor-expired-missing-multi-spaced-plain-domain-digit","editor-expired-missing-multi-spaced-plain-domain-nodigit","editor-expired-missing-multi-compact-dotted-domain-digit","editor-expired-missing-multi-compact-dotted-domain-nodigit","editor-expired-missing-multi-compact-plain-domain-digit","editor-expired-missing-multi-compact-plain-domain-nodigit","editor-expired-missing-single-spaced-dotted-domain-digit","editor-expired-missing-single-spaced-dotted-domain-nodigit","editor-expired-missing-single-spaced-plain-domain-digit","editor-expired-missing-single-spaced-plain-domain-nodigit","editor-expired-missing-single-compact-dotted-domain-digit","editor-expired-missing-single-compact-dotted-domain-nodigit","editor-expired-missing-single-compact-plain-domain-digit","editor-expired-missing-single-compact-plain-domain-nodigit","viewer-expired-missing-multi-spaced-dotted-domain-digit","viewer-expired-missing-multi-spaced-dotted-domain-nodigit","viewer-expired-missing-multi-spaced-plain-domain-digit","viewer-expired-missing-multi-spaced-plain-domain-nodigit","viewer-expired-missing-multi-compact-dotted-domain-digit","viewer-expired-missing-multi-compact-dotted-domain-nodigit","viewer-expired-missing-multi-compact-plain-domain-digit","viewer-expired-missing-multi-compact-plain-domain-nodigit","viewer-expired-missing-single-spaced-dotted-domain-digit","viewer-expired-missing-single-spaced-dotted-domain-nodigit","viewer-expired-missing-single-spaced-plain-domain-digit","viewer-expired-missing-single-spaced-plain-domain-nodigit","viewer-expired-missing-single-compact-dotted-domain-digit","viewer-expired-missing-single-compact-dotted-domain-nodigit","viewer-expired-missing-single-compact-plain-domain-digit","viewer-expired-missing-single-compact-plain-domain-nodigit"],
          },
        },
        {
          name: "excludeCompleteCategory",
          in: "query",
          schema: {
            type: "string",
            enum: ["editor-active-recorded-multi-spaced-dotted-domain-digit","editor-active-recorded-multi-spaced-dotted-domain-nodigit","editor-active-recorded-multi-spaced-plain-domain-digit","editor-active-recorded-multi-spaced-plain-domain-nodigit","editor-active-recorded-multi-compact-dotted-domain-digit","editor-active-recorded-multi-compact-dotted-domain-nodigit","editor-active-recorded-multi-compact-plain-domain-digit","editor-active-recorded-multi-compact-plain-domain-nodigit","editor-active-recorded-single-spaced-dotted-domain-digit","editor-active-recorded-single-spaced-dotted-domain-nodigit","editor-active-recorded-single-spaced-plain-domain-digit","editor-active-recorded-single-spaced-plain-domain-nodigit","editor-active-recorded-single-compact-dotted-domain-digit","editor-active-recorded-single-compact-dotted-domain-nodigit","editor-active-recorded-single-compact-plain-domain-digit","editor-active-recorded-single-compact-plain-domain-nodigit","viewer-active-recorded-multi-spaced-dotted-domain-digit","viewer-active-recorded-multi-spaced-dotted-domain-nodigit","viewer-active-recorded-multi-spaced-plain-domain-digit","viewer-active-recorded-multi-spaced-plain-domain-nodigit","viewer-active-recorded-multi-compact-dotted-domain-digit","viewer-active-recorded-multi-compact-dotted-domain-nodigit","viewer-active-recorded-multi-compact-plain-domain-digit","viewer-active-recorded-multi-compact-plain-domain-nodigit","viewer-active-recorded-single-spaced-dotted-domain-digit","viewer-active-recorded-single-spaced-dotted-domain-nodigit","viewer-active-recorded-single-spaced-plain-domain-digit","viewer-active-recorded-single-spaced-plain-domain-nodigit","viewer-active-recorded-single-compact-dotted-domain-digit","viewer-active-recorded-single-compact-dotted-domain-nodigit","viewer-active-recorded-single-compact-plain-domain-digit","viewer-active-recorded-single-compact-plain-domain-nodigit","editor-active-missing-multi-spaced-dotted-domain-digit","editor-active-missing-multi-spaced-dotted-domain-nodigit","editor-active-missing-multi-spaced-plain-domain-digit","editor-active-missing-multi-spaced-plain-domain-nodigit","editor-active-missing-multi-compact-dotted-domain-digit","editor-active-missing-multi-compact-dotted-domain-nodigit","editor-active-missing-multi-compact-plain-domain-digit","editor-active-missing-multi-compact-plain-domain-nodigit","editor-active-missing-single-spaced-dotted-domain-digit","editor-active-missing-single-spaced-dotted-domain-nodigit","editor-active-missing-single-spaced-plain-domain-digit","editor-active-missing-single-spaced-plain-domain-nodigit","editor-active-missing-single-compact-dotted-domain-digit","editor-active-missing-single-compact-dotted-domain-nodigit","editor-active-missing-single-compact-plain-domain-digit","editor-active-missing-single-compact-plain-domain-nodigit","viewer-active-missing-multi-spaced-dotted-domain-digit","viewer-active-missing-multi-spaced-dotted-domain-nodigit","viewer-active-missing-multi-spaced-plain-domain-digit","viewer-active-missing-multi-spaced-plain-domain-nodigit","viewer-active-missing-multi-compact-dotted-domain-digit","viewer-active-missing-multi-compact-dotted-domain-nodigit","viewer-active-missing-multi-compact-plain-domain-digit","viewer-active-missing-multi-compact-plain-domain-nodigit","viewer-active-missing-single-spaced-dotted-domain-digit","viewer-active-missing-single-spaced-dotted-domain-nodigit","viewer-active-missing-single-spaced-plain-domain-digit","viewer-active-missing-single-spaced-plain-domain-nodigit","viewer-active-missing-single-compact-dotted-domain-digit","viewer-active-missing-single-compact-dotted-domain-nodigit","viewer-active-missing-single-compact-plain-domain-digit","viewer-active-missing-single-compact-plain-domain-nodigit","editor-expired-recorded-multi-spaced-dotted-domain-digit","editor-expired-recorded-multi-spaced-dotted-domain-nodigit","editor-expired-recorded-multi-spaced-plain-domain-digit","editor-expired-recorded-multi-spaced-plain-domain-nodigit","editor-expired-recorded-multi-compact-dotted-domain-digit","editor-expired-recorded-multi-compact-dotted-domain-nodigit","editor-expired-recorded-multi-compact-plain-domain-digit","editor-expired-recorded-multi-compact-plain-domain-nodigit","editor-expired-recorded-single-spaced-dotted-domain-digit","editor-expired-recorded-single-spaced-dotted-domain-nodigit","editor-expired-recorded-single-spaced-plain-domain-digit","editor-expired-recorded-single-spaced-plain-domain-nodigit","editor-expired-recorded-single-compact-dotted-domain-digit","editor-expired-recorded-single-compact-dotted-domain-nodigit","editor-expired-recorded-single-compact-plain-domain-digit","editor-expired-recorded-single-compact-plain-domain-nodigit","viewer-expired-recorded-multi-spaced-dotted-domain-digit","viewer-expired-recorded-multi-spaced-dotted-domain-nodigit","viewer-expired-recorded-multi-spaced-plain-domain-digit","viewer-expired-recorded-multi-spaced-plain-domain-nodigit","viewer-expired-recorded-multi-compact-dotted-domain-digit","viewer-expired-recorded-multi-compact-dotted-domain-nodigit","viewer-expired-recorded-multi-compact-plain-domain-digit","viewer-expired-recorded-multi-compact-plain-domain-nodigit","viewer-expired-recorded-single-spaced-dotted-domain-digit","viewer-expired-recorded-single-spaced-dotted-domain-nodigit","viewer-expired-recorded-single-spaced-plain-domain-digit","viewer-expired-recorded-single-spaced-plain-domain-nodigit","viewer-expired-recorded-single-compact-dotted-domain-digit","viewer-expired-recorded-single-compact-dotted-domain-nodigit","viewer-expired-recorded-single-compact-plain-domain-digit","viewer-expired-recorded-single-compact-plain-domain-nodigit","editor-expired-missing-multi-spaced-dotted-domain-digit","editor-expired-missing-multi-spaced-dotted-domain-nodigit","editor-expired-missing-multi-spaced-plain-domain-digit","editor-expired-missing-multi-spaced-plain-domain-nodigit","editor-expired-missing-multi-compact-dotted-domain-digit","editor-expired-missing-multi-compact-dotted-domain-nodigit","editor-expired-missing-multi-compact-plain-domain-digit","editor-expired-missing-multi-compact-plain-domain-nodigit","editor-expired-missing-single-spaced-dotted-domain-digit","editor-expired-missing-single-spaced-dotted-domain-nodigit","editor-expired-missing-single-spaced-plain-domain-digit","editor-expired-missing-single-spaced-plain-domain-nodigit","editor-expired-missing-single-compact-dotted-domain-digit","editor-expired-missing-single-compact-dotted-domain-nodigit","editor-expired-missing-single-compact-plain-domain-digit","editor-expired-missing-single-compact-plain-domain-nodigit","viewer-expired-missing-multi-spaced-dotted-domain-digit","viewer-expired-missing-multi-spaced-dotted-domain-nodigit","viewer-expired-missing-multi-spaced-plain-domain-digit","viewer-expired-missing-multi-spaced-plain-domain-nodigit","viewer-expired-missing-multi-compact-dotted-domain-digit","viewer-expired-missing-multi-compact-dotted-domain-nodigit","viewer-expired-missing-multi-compact-plain-domain-digit","viewer-expired-missing-multi-compact-plain-domain-nodigit","viewer-expired-missing-single-spaced-dotted-domain-digit","viewer-expired-missing-single-spaced-dotted-domain-nodigit","viewer-expired-missing-single-spaced-plain-domain-digit","viewer-expired-missing-single-spaced-plain-domain-nodigit","viewer-expired-missing-single-compact-dotted-domain-digit","viewer-expired-missing-single-compact-dotted-domain-nodigit","viewer-expired-missing-single-compact-plain-domain-digit","viewer-expired-missing-single-compact-plain-domain-nodigit"],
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
          name: "expiresMillisecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 999 },
        },
        {
          name: "excludeExpiresMillisecond",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 999 },
        },
        {
          name: "tldLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "excludeTldLength",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "minLocalSegments",
          in: "query",
          schema: { type: "integer", minimum: 0, maximum: 1000 },
        },
        {
          name: "maxLocalSegments",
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
              "expires-asc",
              "expires-desc",
              "name-asc",
              "name-desc",
              "email-asc",
              "email-desc",
              "relevance",
              "role",
              "role-desc",
              "domain-asc",
              "domain-desc",
              "name-length-asc",
              "name-length-desc",
              "email-length-asc",
              "email-length-desc",
              "active-first",
              "expired-first",
              "lifecycle",
              "lifecycle-desc",
              "domain-length-asc",
              "domain-length-desc",
              "validity-asc",
              "validity-desc",
              "category",
              "category-desc",
              "created-month-asc",
              "created-month-desc",
              "expires-month-asc",
              "expires-month-desc",
              "local-length-asc",
              "local-length-desc",
              "state-category",
              "state-category-desc",
              "created-weekday-asc",
              "created-weekday-desc",
              "expires-weekday-asc",
              "expires-weekday-desc",
              "created-day-asc",
              "created-day-desc",
              "expires-day-asc",
              "expires-day-desc",
              "total-length-asc",
              "total-length-desc",
              "longest-length-asc",
              "longest-length-desc",
              "domain-labels-asc",
              "domain-labels-desc",
              "detail-category",
              "detail-category-desc",
              "created-hour-asc",
              "created-hour-desc",
              "expires-hour-asc",
              "expires-hour-desc",
              "combined-length-asc",
              "combined-length-desc",
              "shortest-length-asc",
              "shortest-length-desc",
              "extended-category",
              "extended-category-desc",
              "created-minute-asc",
              "created-minute-desc",
              "expires-minute-asc",
              "expires-minute-desc",
              "length-spread-asc",
              "length-spread-desc",
              "full-category",
              "full-category-desc",
              "created-second-asc",
              "created-second-desc",
              "expires-second-asc",
              "expires-second-desc",
              "median-length-asc",
              "median-length-desc",
              "name-words-asc",
              "name-words-desc",
              "complete-category",
              "complete-category-desc",
              "created-millisecond-asc",
              "created-millisecond-desc",
              "expires-millisecond-asc",
              "expires-millisecond-desc",
              "tld-length-asc",
              "tld-length-desc",
              "local-segments-asc",
              "local-segments-desc",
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
          name: "expiresFrom",
          in: "query",
          schema: { type: "string", format: "date-time" },
        },
        {
          name: "expiresTo",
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
            "Pending and expired invitations (owner only; a Bearer API key needs the admin scope), optionally filtered by keyword terms with quoted phrases and -term exclusions, search target, role, excluded role, status, excluded status, email domain, excluded domain, created year (UTC), excluded created year, name length range, combined role/status state, excluded combined state, expiry year (UTC), excluded expiry year, email length range, validity period in days, creation-time record, record category (status combined with creation-time record) and excluded record category, created month and excluded created month, expiry month and excluded expiry month (UTC, YYYY-MM), local-part and domain length ranges, state category (role combined with status and creation-time record) and excluded state category, created weekday and excluded created weekday, expiry weekday and excluded expiry weekday, created day and excluded created day, expiry day and excluded expiry day (UTC), combined name-and-email length, longest-field (name, local part, or domain) length, and domain label count ranges, detail category (role combined with status, creation-time record, and domain shape) and excluded detail category, created hour and excluded created hour, expiry hour and excluded expiry hour (UTC), combined name, local-part, and domain length and shortest-field length ranges, extended category (detail category combined with name spacing) and excluded extended category, created minute and excluded created minute, expiry minute and excluded expiry minute (UTC), longest-to-shortest field length spread range, full category (extended category combined with local-part dot) and excluded full category, created second and excluded created second, expiry second and excluded expiry second (UTC), median-field (name, local part, or domain) length range, name word count range, complete category (full category combined with domain digit) and excluded complete category, created millisecond and excluded created millisecond, expiry millisecond and excluded expiry millisecond (UTC), top-level domain length and excluded top-level domain length, local-part segment count range, and longest name word length range, created period, and expiry period and sorted (default is created ascending, invitations without a recorded creation time last, including in validity, created-month, created-weekday, created-day, created-hour, created-minute, created-second, and created-millisecond orders), with total, totalAll, and per-role, per-status, per-domain, creation-record, per-created-year, per-combined-state, per-record-category, per-created-month, per-expiry-month, per-expiry-year, per-state-category, per-created-weekday, per-expiry-weekday, per-created-day, per-expiry-day, per-detail-category, per-created-hour, per-expiry-hour, per-extended-category, per-created-minute, per-expiry-minute, per-full-category, per-created-second, per-expiry-second, per-complete-category, per-created-millisecond, per-expiry-millisecond, and per-top-level-domain-length counts computed before filtering. Invitation tokens and their digests are never included.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: [
                  "invitations",
                  "total",
                  "totalAll",
                  "roles",
                  "statuses",
                  "domains",
                  "createdRecords",
                  "years",
                  "lifecycles",
                  "categories",
                  "createdMonths",
                  "expiresMonths",
                  "expiryYears",
                  "stateCategories",
                  "createdWeekdays",
                  "expiresWeekdays",
                  "createdDays",
                  "expiresDays",
                  "detailCategories",
                  "createdHours",
                  "expiresHours",
                  "extendedCategories",
                  "createdMinutes",
                  "expiresMinutes",
                  "fullCategories",
                  "createdSeconds",
                  "expiresSeconds",
                  "completeCategories",
                  "createdMilliseconds",
                  "expiresMilliseconds",
                  "tldLengths",
                ],
                properties: {
                  invitations: {
                    type: "array",
                    items: {
                      $ref: "#/components/schemas/PendingInvitation",
                    },
                  },
                  total: { type: "integer", minimum: 0 },
                  totalAll: { type: "integer", minimum: 0 },
                  roles: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["role", "count"],
                      properties: {
                        role: {
                          type: "string",
                          enum: ["editor", "viewer"],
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
                          enum: ["active", "expired"],
                        },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  domains: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["domain", "count"],
                      properties: {
                        domain: { type: "string" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  createdRecords: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["record", "count"],
                      properties: {
                        record: {
                          type: "string",
                          enum: ["recorded", "missing"],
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
                            "editor-active",
                            "viewer-active",
                            "editor-expired",
                            "viewer-expired",
                          ],
                        },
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
                            "active-recorded",
                            "active-missing",
                            "expired-recorded",
                            "expired-missing",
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
                  expiresMonths: {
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
                  expiryYears: {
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
                  stateCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["stateCategory", "count"],
                      properties: {
                        stateCategory: {
                          type: "string",
                          enum: [
                            "editor-active-recorded",
                            "viewer-active-recorded",
                            "editor-active-missing",
                            "viewer-active-missing",
                            "editor-expired-recorded",
                            "viewer-expired-recorded",
                            "editor-expired-missing",
                            "viewer-expired-missing",
                          ],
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
                        weekday: { type: "integer" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  expiresWeekdays: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["weekday", "count"],
                      properties: {
                        weekday: { type: "integer" },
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
                        day: { type: "integer" },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  expiresDays: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["day", "count"],
                      properties: {
                        day: { type: "integer" },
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
                          enum: ["editor-active-recorded-multi","editor-active-recorded-single","viewer-active-recorded-multi","viewer-active-recorded-single","editor-active-missing-multi","editor-active-missing-single","viewer-active-missing-multi","viewer-active-missing-single","editor-expired-recorded-multi","editor-expired-recorded-single","viewer-expired-recorded-multi","viewer-expired-recorded-single","editor-expired-missing-multi","editor-expired-missing-single","viewer-expired-missing-multi","viewer-expired-missing-single"],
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
                  expiresHours: {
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
                          enum: ["editor-active-recorded-multi-spaced","editor-active-recorded-multi-compact","editor-active-recorded-single-spaced","editor-active-recorded-single-compact","viewer-active-recorded-multi-spaced","viewer-active-recorded-multi-compact","viewer-active-recorded-single-spaced","viewer-active-recorded-single-compact","editor-active-missing-multi-spaced","editor-active-missing-multi-compact","editor-active-missing-single-spaced","editor-active-missing-single-compact","viewer-active-missing-multi-spaced","viewer-active-missing-multi-compact","viewer-active-missing-single-spaced","viewer-active-missing-single-compact","editor-expired-recorded-multi-spaced","editor-expired-recorded-multi-compact","editor-expired-recorded-single-spaced","editor-expired-recorded-single-compact","viewer-expired-recorded-multi-spaced","viewer-expired-recorded-multi-compact","viewer-expired-recorded-single-spaced","viewer-expired-recorded-single-compact","editor-expired-missing-multi-spaced","editor-expired-missing-multi-compact","editor-expired-missing-single-spaced","editor-expired-missing-single-compact","viewer-expired-missing-multi-spaced","viewer-expired-missing-multi-compact","viewer-expired-missing-single-spaced","viewer-expired-missing-single-compact"],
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
                  expiresMinutes: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["minute", "count"],
                      properties: {
                        minute: { type: "integer", minimum: 0, maximum: 59 },
                        count: { type: "integer", minimum: 0 },
                        fullCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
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
                  expiresSeconds: {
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
                },
                      fullCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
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
                  expiresSeconds: {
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
                },
                    fullCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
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
                  expiresSeconds: {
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
                },
                  fullCategories: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["category", "count"],
                      properties: {
                        category: {
                          type: "string",
                          enum: ["editor-active-recorded-multi-spaced-dotted","editor-active-recorded-multi-spaced-plain","editor-active-recorded-multi-compact-dotted","editor-active-recorded-multi-compact-plain","editor-active-recorded-single-spaced-dotted","editor-active-recorded-single-spaced-plain","editor-active-recorded-single-compact-dotted","editor-active-recorded-single-compact-plain","viewer-active-recorded-multi-spaced-dotted","viewer-active-recorded-multi-spaced-plain","viewer-active-recorded-multi-compact-dotted","viewer-active-recorded-multi-compact-plain","viewer-active-recorded-single-spaced-dotted","viewer-active-recorded-single-spaced-plain","viewer-active-recorded-single-compact-dotted","viewer-active-recorded-single-compact-plain","editor-active-missing-multi-spaced-dotted","editor-active-missing-multi-spaced-plain","editor-active-missing-multi-compact-dotted","editor-active-missing-multi-compact-plain","editor-active-missing-single-spaced-dotted","editor-active-missing-single-spaced-plain","editor-active-missing-single-compact-dotted","editor-active-missing-single-compact-plain","viewer-active-missing-multi-spaced-dotted","viewer-active-missing-multi-spaced-plain","viewer-active-missing-multi-compact-dotted","viewer-active-missing-multi-compact-plain","viewer-active-missing-single-spaced-dotted","viewer-active-missing-single-spaced-plain","viewer-active-missing-single-compact-dotted","viewer-active-missing-single-compact-plain","editor-expired-recorded-multi-spaced-dotted","editor-expired-recorded-multi-spaced-plain","editor-expired-recorded-multi-compact-dotted","editor-expired-recorded-multi-compact-plain","editor-expired-recorded-single-spaced-dotted","editor-expired-recorded-single-spaced-plain","editor-expired-recorded-single-compact-dotted","editor-expired-recorded-single-compact-plain","viewer-expired-recorded-multi-spaced-dotted","viewer-expired-recorded-multi-spaced-plain","viewer-expired-recorded-multi-compact-dotted","viewer-expired-recorded-multi-compact-plain","viewer-expired-recorded-single-spaced-dotted","viewer-expired-recorded-single-spaced-plain","viewer-expired-recorded-single-compact-dotted","viewer-expired-recorded-single-compact-plain","editor-expired-missing-multi-spaced-dotted","editor-expired-missing-multi-spaced-plain","editor-expired-missing-multi-compact-dotted","editor-expired-missing-multi-compact-plain","editor-expired-missing-single-spaced-dotted","editor-expired-missing-single-spaced-plain","editor-expired-missing-single-compact-dotted","editor-expired-missing-single-compact-plain","viewer-expired-missing-multi-spaced-dotted","viewer-expired-missing-multi-spaced-plain","viewer-expired-missing-multi-compact-dotted","viewer-expired-missing-multi-compact-plain","viewer-expired-missing-single-spaced-dotted","viewer-expired-missing-single-spaced-plain","viewer-expired-missing-single-compact-dotted","viewer-expired-missing-single-compact-plain"],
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
                  expiresSeconds: {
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
                        category: {
                          type: "string",
                          enum: ["editor-active-recorded-multi-spaced-dotted-domain-digit","editor-active-recorded-multi-spaced-dotted-domain-nodigit","editor-active-recorded-multi-spaced-plain-domain-digit","editor-active-recorded-multi-spaced-plain-domain-nodigit","editor-active-recorded-multi-compact-dotted-domain-digit","editor-active-recorded-multi-compact-dotted-domain-nodigit","editor-active-recorded-multi-compact-plain-domain-digit","editor-active-recorded-multi-compact-plain-domain-nodigit","editor-active-recorded-single-spaced-dotted-domain-digit","editor-active-recorded-single-spaced-dotted-domain-nodigit","editor-active-recorded-single-spaced-plain-domain-digit","editor-active-recorded-single-spaced-plain-domain-nodigit","editor-active-recorded-single-compact-dotted-domain-digit","editor-active-recorded-single-compact-dotted-domain-nodigit","editor-active-recorded-single-compact-plain-domain-digit","editor-active-recorded-single-compact-plain-domain-nodigit","viewer-active-recorded-multi-spaced-dotted-domain-digit","viewer-active-recorded-multi-spaced-dotted-domain-nodigit","viewer-active-recorded-multi-spaced-plain-domain-digit","viewer-active-recorded-multi-spaced-plain-domain-nodigit","viewer-active-recorded-multi-compact-dotted-domain-digit","viewer-active-recorded-multi-compact-dotted-domain-nodigit","viewer-active-recorded-multi-compact-plain-domain-digit","viewer-active-recorded-multi-compact-plain-domain-nodigit","viewer-active-recorded-single-spaced-dotted-domain-digit","viewer-active-recorded-single-spaced-dotted-domain-nodigit","viewer-active-recorded-single-spaced-plain-domain-digit","viewer-active-recorded-single-spaced-plain-domain-nodigit","viewer-active-recorded-single-compact-dotted-domain-digit","viewer-active-recorded-single-compact-dotted-domain-nodigit","viewer-active-recorded-single-compact-plain-domain-digit","viewer-active-recorded-single-compact-plain-domain-nodigit","editor-active-missing-multi-spaced-dotted-domain-digit","editor-active-missing-multi-spaced-dotted-domain-nodigit","editor-active-missing-multi-spaced-plain-domain-digit","editor-active-missing-multi-spaced-plain-domain-nodigit","editor-active-missing-multi-compact-dotted-domain-digit","editor-active-missing-multi-compact-dotted-domain-nodigit","editor-active-missing-multi-compact-plain-domain-digit","editor-active-missing-multi-compact-plain-domain-nodigit","editor-active-missing-single-spaced-dotted-domain-digit","editor-active-missing-single-spaced-dotted-domain-nodigit","editor-active-missing-single-spaced-plain-domain-digit","editor-active-missing-single-spaced-plain-domain-nodigit","editor-active-missing-single-compact-dotted-domain-digit","editor-active-missing-single-compact-dotted-domain-nodigit","editor-active-missing-single-compact-plain-domain-digit","editor-active-missing-single-compact-plain-domain-nodigit","viewer-active-missing-multi-spaced-dotted-domain-digit","viewer-active-missing-multi-spaced-dotted-domain-nodigit","viewer-active-missing-multi-spaced-plain-domain-digit","viewer-active-missing-multi-spaced-plain-domain-nodigit","viewer-active-missing-multi-compact-dotted-domain-digit","viewer-active-missing-multi-compact-dotted-domain-nodigit","viewer-active-missing-multi-compact-plain-domain-digit","viewer-active-missing-multi-compact-plain-domain-nodigit","viewer-active-missing-single-spaced-dotted-domain-digit","viewer-active-missing-single-spaced-dotted-domain-nodigit","viewer-active-missing-single-spaced-plain-domain-digit","viewer-active-missing-single-spaced-plain-domain-nodigit","viewer-active-missing-single-compact-dotted-domain-digit","viewer-active-missing-single-compact-dotted-domain-nodigit","viewer-active-missing-single-compact-plain-domain-digit","viewer-active-missing-single-compact-plain-domain-nodigit","editor-expired-recorded-multi-spaced-dotted-domain-digit","editor-expired-recorded-multi-spaced-dotted-domain-nodigit","editor-expired-recorded-multi-spaced-plain-domain-digit","editor-expired-recorded-multi-spaced-plain-domain-nodigit","editor-expired-recorded-multi-compact-dotted-domain-digit","editor-expired-recorded-multi-compact-dotted-domain-nodigit","editor-expired-recorded-multi-compact-plain-domain-digit","editor-expired-recorded-multi-compact-plain-domain-nodigit","editor-expired-recorded-single-spaced-dotted-domain-digit","editor-expired-recorded-single-spaced-dotted-domain-nodigit","editor-expired-recorded-single-spaced-plain-domain-digit","editor-expired-recorded-single-spaced-plain-domain-nodigit","editor-expired-recorded-single-compact-dotted-domain-digit","editor-expired-recorded-single-compact-dotted-domain-nodigit","editor-expired-recorded-single-compact-plain-domain-digit","editor-expired-recorded-single-compact-plain-domain-nodigit","viewer-expired-recorded-multi-spaced-dotted-domain-digit","viewer-expired-recorded-multi-spaced-dotted-domain-nodigit","viewer-expired-recorded-multi-spaced-plain-domain-digit","viewer-expired-recorded-multi-spaced-plain-domain-nodigit","viewer-expired-recorded-multi-compact-dotted-domain-digit","viewer-expired-recorded-multi-compact-dotted-domain-nodigit","viewer-expired-recorded-multi-compact-plain-domain-digit","viewer-expired-recorded-multi-compact-plain-domain-nodigit","viewer-expired-recorded-single-spaced-dotted-domain-digit","viewer-expired-recorded-single-spaced-dotted-domain-nodigit","viewer-expired-recorded-single-spaced-plain-domain-digit","viewer-expired-recorded-single-spaced-plain-domain-nodigit","viewer-expired-recorded-single-compact-dotted-domain-digit","viewer-expired-recorded-single-compact-dotted-domain-nodigit","viewer-expired-recorded-single-compact-plain-domain-digit","viewer-expired-recorded-single-compact-plain-domain-nodigit","editor-expired-missing-multi-spaced-dotted-domain-digit","editor-expired-missing-multi-spaced-dotted-domain-nodigit","editor-expired-missing-multi-spaced-plain-domain-digit","editor-expired-missing-multi-spaced-plain-domain-nodigit","editor-expired-missing-multi-compact-dotted-domain-digit","editor-expired-missing-multi-compact-dotted-domain-nodigit","editor-expired-missing-multi-compact-plain-domain-digit","editor-expired-missing-multi-compact-plain-domain-nodigit","editor-expired-missing-single-spaced-dotted-domain-digit","editor-expired-missing-single-spaced-dotted-domain-nodigit","editor-expired-missing-single-spaced-plain-domain-digit","editor-expired-missing-single-spaced-plain-domain-nodigit","editor-expired-missing-single-compact-dotted-domain-digit","editor-expired-missing-single-compact-dotted-domain-nodigit","editor-expired-missing-single-compact-plain-domain-digit","editor-expired-missing-single-compact-plain-domain-nodigit","viewer-expired-missing-multi-spaced-dotted-domain-digit","viewer-expired-missing-multi-spaced-dotted-domain-nodigit","viewer-expired-missing-multi-spaced-plain-domain-digit","viewer-expired-missing-multi-spaced-plain-domain-nodigit","viewer-expired-missing-multi-compact-dotted-domain-digit","viewer-expired-missing-multi-compact-dotted-domain-nodigit","viewer-expired-missing-multi-compact-plain-domain-digit","viewer-expired-missing-multi-compact-plain-domain-nodigit","viewer-expired-missing-single-spaced-dotted-domain-digit","viewer-expired-missing-single-spaced-dotted-domain-nodigit","viewer-expired-missing-single-spaced-plain-domain-digit","viewer-expired-missing-single-spaced-plain-domain-nodigit","viewer-expired-missing-single-compact-dotted-domain-digit","viewer-expired-missing-single-compact-dotted-domain-nodigit","viewer-expired-missing-single-compact-plain-domain-digit","viewer-expired-missing-single-compact-plain-domain-nodigit"],
                        },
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
                        millisecond: { type: "integer", minimum: 0, maximum: 999 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  expiresMilliseconds: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["millisecond", "count"],
                      properties: {
                        millisecond: { type: "integer", minimum: 0, maximum: 999 },
                        count: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                  tldLengths: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["tldLength", "count"],
                      properties: {
                        tldLength: { type: "integer", minimum: 0 },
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
            schema: { $ref: "#/components/schemas/Invitation" },
          },
        },
      },
      responses: {
        "201": {
          description:
            "Invitation created; mail.status reports delivery (disabled, sent, or failed). The raw token is included only outside production.",
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/InvitationCreated" },
            },
          },
        },
        "403": { $ref: "#/components/responses/Forbidden" },
      },
    },
  },
  "/api/workspace/members/{id}": {
    patch: {
      tags: ["workspace"],
      security: [{ cookieSession: [] }, { bearerApiKey: [] }],
      parameters: [{ $ref: "#/components/parameters/Id" }],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/RoleUpdate" },
          },
        },
      },
      responses: {
        "200": { description: "Role updated" },
        "403": { $ref: "#/components/responses/Forbidden" },
      },
    },
    delete: {
      tags: ["workspace"],
      security: [{ cookieSession: [] }, { bearerApiKey: [] }],
      parameters: [{ $ref: "#/components/parameters/Id" }],
      responses: { "204": { description: "Member removed" } },
    },
  },
};
