// 📖 OpenAPI 仕様書
// API の公開契約。契約テスト（test/contract.mjs）が、この文書に載る
// 全操作の実在と、参照（$ref）の解決可能性を検証する。

// 🔎 実行履歴の検索条件。一覧・集計・エクスポートで共有する。
const runSearchParameters = [
  {
    name: "q",
    in: "query",
    schema: { type: "string", maxLength: 200 },
    description:
      "Keyword as space-separated terms (all must match), \"quoted phrases\", and -term exclusions, matched against message, recipe, output, error, actor, source, modules used, and identifiers",
  },
  {
    name: "match",
    in: "query",
    schema: {
      type: "string",
      enum: ["all", "id", "message", "recipe", "output", "error", "actor", "module"],
    },
    description: "Keyword target; all (default) also covers status, mode, source, and identifiers",
  },
  { name: "recipeId", in: "query", schema: { type: "string" } },
  { name: "excludeRecipeId", in: "query", schema: { type: "string" } },
  {
    name: "status",
    in: "query",
    schema: { type: "string", enum: ["success", "failed"] },
  },
  {
    name: "excludeStatus",
    in: "query",
    schema: { type: "string", enum: ["success", "failed"] },
  },
  {
    name: "mode",
    in: "query",
    schema: { type: "string", enum: ["demo", "llm"] },
  },
  {
    name: "excludeMode",
    in: "query",
    schema: { type: "string", enum: ["demo", "llm"] },
  },
  {
    name: "actorKind",
    in: "query",
    schema: {
      type: "string",
      enum: ["member", "api_key", "webhook", "schedule", "anonymous", "unknown"],
    },
    description: "Filter by actor kind; unknown covers legacy unattributed runs",
  },
  {
    name: "excludeActorKind",
    in: "query",
    schema: {
      type: "string",
      enum: ["member", "api_key", "webhook", "schedule", "anonymous", "unknown"],
    },
  },
  {
    name: "actorId",
    in: "query",
    schema: { type: "string", maxLength: 200 },
    description: "Exact actor identifier (member, API key, trigger, or schedule id)",
  },
  {
    name: "actor",
    in: "query",
    schema: { type: "string", maxLength: 200 },
    description:
      "Keyword (space-separated terms, quoted phrases, -term exclusions) matched against actor id, name, prefix, role, and kind",
  },
  {
    name: "source",
    in: "query",
    schema: { type: "string", enum: ["direct", "webhook", "schedule"] },
    description: "Entry point; direct means neither webhook nor schedule",
  },
  {
    name: "excludeSource",
    in: "query",
    schema: { type: "string", enum: ["direct", "webhook", "schedule"] },
  },
  {
    name: "errorCode",
    in: "query",
    schema: { type: "string", enum: ["TIMEOUT", "CONCURRENCY_LIMIT"] },
  },
  {
    name: "excludeErrorCode",
    in: "query",
    schema: { type: "string", enum: ["TIMEOUT", "CONCURRENCY_LIMIT"] },
  },
  { name: "role", in: "query", schema: { type: "string", maxLength: 100 } },
  {
    name: "excludeRole",
    in: "query",
    schema: { type: "string", maxLength: 100 },
  },
  {
    name: "createdYear",
    in: "query",
    schema: { type: "integer", minimum: 1970, maximum: 9999 },
    description: "Run year in UTC",
  },
  {
    name: "excludeCreatedYear",
    in: "query",
    schema: { type: "integer", minimum: 1970, maximum: 9999 },
  },
  {
    name: "resultKind",
    in: "query",
    schema: {
      type: "string",
      enum: ["success-demo", "success-llm", "failed-demo", "failed-llm"],
    },
    description: "Combined status and mode",
  },
  {
    name: "excludeResultKind",
    in: "query",
    schema: {
      type: "string",
      enum: ["success-demo", "success-llm", "failed-demo", "failed-llm"],
    },
  },
  {
    name: "createdMonth",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 12 },
    description: "Run month in UTC",
  },
  {
    name: "excludeCreatedMonth",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 12 },
  },
  {
    name: "minOutputLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000000 },
    description: "Output length in code points",
  },
  {
    name: "maxOutputLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000000 },
  },
  {
    name: "minErrorLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000000 },
    description: "Error length in code points; no error counts as 0",
  },
  {
    name: "maxErrorLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000000 },
  },
  {
    name: "minMessageLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 12000 },
    description: "Input length in code points",
  },
  {
    name: "maxMessageLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 12000 },
  },
  {
    name: "originKind",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success",
        "direct-failed",
        "webhook-success",
        "webhook-failed",
        "schedule-success",
        "schedule-failed",
      ],
    },
    description: "Combined entry point and status",
  },
  {
    name: "excludeOriginKind",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success",
        "direct-failed",
        "webhook-success",
        "webhook-failed",
        "schedule-success",
        "schedule-failed",
      ],
    },
  },
  {
    name: "createdYearMonth",
    in: "query",
    schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
    description: "Run year-month in UTC",
  },
  {
    name: "excludeCreatedYearMonth",
    in: "query",
    schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
  },
  {
    name: "createdWeekday",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 6 },
    description: "Run weekday in UTC (0 is Sunday)",
  },
  {
    name: "excludeCreatedWeekday",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 6 },
  },
  {
    name: "minIdLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
    description: "Run id length in code points",
  },
  {
    name: "maxIdLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
  },
  {
    name: "minRecipeIdLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
    description: "Recipe id length in code points",
  },
  {
    name: "maxRecipeIdLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
  },
  {
    name: "minActorNameLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
    description: "Actor name length in code points; no recorded name counts as 0",
  },
  {
    name: "maxActorNameLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
  },
  {
    name: "detailCategory",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success-demo",
        "direct-success-llm",
        "direct-failed-demo",
        "direct-failed-llm",
        "webhook-success-demo",
        "webhook-success-llm",
        "webhook-failed-demo",
        "webhook-failed-llm",
        "schedule-success-demo",
        "schedule-success-llm",
        "schedule-failed-demo",
        "schedule-failed-llm",
      ],
    },
    description: "Combined entry point, status, and mode",
  },
  {
    name: "excludeDetailCategory",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success-demo",
        "direct-success-llm",
        "direct-failed-demo",
        "direct-failed-llm",
        "webhook-success-demo",
        "webhook-success-llm",
        "webhook-failed-demo",
        "webhook-failed-llm",
        "schedule-success-demo",
        "schedule-success-llm",
        "schedule-failed-demo",
        "schedule-failed-llm",
      ],
    },
  },
  {
    name: "createdDay",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 31 },
    description: "Run day of month in UTC",
  },
  {
    name: "excludeCreatedDay",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 31 },
  },
  {
    name: "minTotalLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 3000 },
    description:
      "Combined id, recipe id, and actor name length in code points",
  },
  {
    name: "maxTotalLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 3000 },
  },
  {
    name: "minLongestLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
    description:
      "Longest of id, recipe id, and actor name in code points",
  },
  {
    name: "maxLongestLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
  },
  {
    name: "extendedCategory",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success-demo-versioned",
        "direct-success-demo-unversioned",
        "direct-success-llm-versioned",
        "direct-success-llm-unversioned",
        "direct-failed-demo-versioned",
        "direct-failed-demo-unversioned",
        "direct-failed-llm-versioned",
        "direct-failed-llm-unversioned",
        "webhook-success-demo-versioned",
        "webhook-success-demo-unversioned",
        "webhook-success-llm-versioned",
        "webhook-success-llm-unversioned",
        "webhook-failed-demo-versioned",
        "webhook-failed-demo-unversioned",
        "webhook-failed-llm-versioned",
        "webhook-failed-llm-unversioned",
        "schedule-success-demo-versioned",
        "schedule-success-demo-unversioned",
        "schedule-success-llm-versioned",
        "schedule-success-llm-unversioned",
        "schedule-failed-demo-versioned",
        "schedule-failed-demo-unversioned",
        "schedule-failed-llm-versioned",
        "schedule-failed-llm-unversioned",
      ],
    },
    description:
      "Combined entry point, status, mode, and recorded recipe version presence",
  },
  {
    name: "excludeExtendedCategory",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "direct-success-demo-versioned",
        "direct-success-demo-unversioned",
        "direct-success-llm-versioned",
        "direct-success-llm-unversioned",
        "direct-failed-demo-versioned",
        "direct-failed-demo-unversioned",
        "direct-failed-llm-versioned",
        "direct-failed-llm-unversioned",
        "webhook-success-demo-versioned",
        "webhook-success-demo-unversioned",
        "webhook-success-llm-versioned",
        "webhook-success-llm-unversioned",
        "webhook-failed-demo-versioned",
        "webhook-failed-demo-unversioned",
        "webhook-failed-llm-versioned",
        "webhook-failed-llm-unversioned",
        "schedule-success-demo-versioned",
        "schedule-success-demo-unversioned",
        "schedule-success-llm-versioned",
        "schedule-success-llm-unversioned",
        "schedule-failed-demo-versioned",
        "schedule-failed-demo-unversioned",
        "schedule-failed-llm-versioned",
        "schedule-failed-llm-unversioned",
      ],
    },
  },
  {
    name: "createdHour",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 23 },
    description: "Run hour in UTC",
  },
  {
    name: "excludeCreatedHour",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 23 },
  },
  {
    name: "minShortestLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
    description:
      "Shortest of id, recipe id, and actor name in code points; no recorded actor name counts as 0",
  },
  {
    name: "maxShortestLength",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 1000 },
  },
  {
    name: "hasError",
    in: "query",
    schema: { type: "boolean" },
    description: "Only runs with (true) or without (false) a recorded error message",
  },
  {
    name: "hasRecipeVersion",
    in: "query",
    schema: { type: "boolean" },
    description: "Only runs with (true) or without (false) a recorded recipe version",
  },
  {
    name: "recipeVersion",
    in: "query",
    schema: { type: "integer", minimum: 1, maximum: 1000000 },
  },
  {
    name: "minDurationMs",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 86400000 },
  },
  {
    name: "maxDurationMs",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 86400000 },
  },
  {
    name: "moduleId",
    in: "query",
    schema: { type: "string", maxLength: 120 },
    description: "Only runs whose steps used this module",
  },
  {
    name: "excludeModuleId",
    in: "query",
    schema: { type: "string", maxLength: 120 },
    description: "Exclude runs whose steps used this module",
  },
  {
    name: "minModules",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 10000 },
    description: "Distinct module kinds used",
  },
  {
    name: "maxModules",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 10000 },
  },
  {
    name: "minSteps",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 10000 },
  },
  {
    name: "maxSteps",
    in: "query",
    schema: { type: "integer", minimum: 0, maximum: 10000 },
  },
  {
    name: "order",
    in: "query",
    schema: { type: "string", enum: ["newest", "oldest"], default: "newest" },
  },
  {
    name: "sort",
    in: "query",
    schema: {
      type: "string",
      enum: [
        "relevance",
        "duration-desc",
        "duration-asc",
        "steps-desc",
        "steps-asc",
        "recipe-asc",
        "recipe-desc",
        "version-desc",
        "version-asc",
        "failed-first",
        "success-first",
        "message-length-asc",
        "message-length-desc",
        "modules-asc",
        "modules-desc",
        "result-kind",
        "result-kind-desc",
        "output-length-asc",
        "output-length-desc",
        "error-length-asc",
        "error-length-desc",
        "id-asc",
        "id-desc",
        "origin-kind",
        "origin-kind-desc",
        "created-year-month-asc",
        "created-year-month-desc",
        "created-weekday-asc",
        "created-weekday-desc",
        "id-length-asc",
        "id-length-desc",
        "recipe-id-length-asc",
        "recipe-id-length-desc",
        "actor-name-length-asc",
        "actor-name-length-desc",
        "detail-category",
        "detail-category-desc",
        "created-day-asc",
        "created-day-desc",
        "total-length-asc",
        "total-length-desc",
        "longest-length-asc",
        "longest-length-desc",
        "extended-category",
        "extended-category-desc",
        "created-hour-asc",
        "created-hour-desc",
        "shortest-length-asc",
        "shortest-length-desc",
      ],
    },
    description:
      "Sort by keyword relevance, total duration, step count, recipe id, recorded recipe version (runs without a version last), failed/success first, input length, distinct module kinds, combined status/mode, output length, error length, id, combined entry point/status, run year-month or weekday (runs without a readable date last), id length, recipe id length, actor name length, combined entry point/status/mode, run day of month (runs without a readable date last), combined id/recipe id/actor name length, longest of those fields, combined entry point/status/mode/recorded-version presence, run hour (runs without a readable date last), or shortest of those fields (ties newest first); takes precedence over order",
  },
  {
    name: "from",
    in: "query",
    schema: { type: "string", format: "date-time" },
  },
  { name: "to", in: "query", schema: { type: "string", format: "date-time" } },
] as const;

export const openapiDocument = {
  openapi: "3.1.0",
  info: {
    title: "mojuleagent API",
    version: "2.32.0",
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
    "/api/health": {
      get: {
        tags: ["system"],
        responses: {
          "200": {
            description:
              "Service health (version, LLM mode, mail, external fetch, external marketplace catalog, run notification status, enabled schedule count, run timeout default runTimeoutMs where 0 means unlimited and per-recipe timeoutMs overrides it, run concurrency runConcurrency {limit, queueMax, active, queued} where limit 0 means unlimited, run history retention policy runRetentionMax/runRetentionDays where 0 disables that limit, session lifetime sessionTtlDays, and login lockout policy loginMaxFailures/loginLockoutMinutes/loginFailureWindowMinutes where loginMaxFailures 0 disables lockout)",
          },
        },
      },
    },
    "/api/modules": {
      get: {
        tags: ["system"],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "input",
                "knowledge",
                "reasoning",
                "transform",
                "control",
                "output",
              ],
            },
          },
          {
            name: "excludeCategory",
            in: "query",
            description: "Exclude modules in this category",
            schema: {
              type: "string",
              enum: [
                "input",
                "knowledge",
                "reasoning",
                "transform",
                "control",
                "output",
              ],
            },
          },
          {
            name: "match",
            in: "query",
            description:
              "Keyword target; q is space-separated terms (all must match), \"quoted phrases\", and -term exclusions",
            schema: {
              type: "string",
              enum: ["all", "name", "description", "id", "category", "port"],
            },
          },
          {
            name: "portType",
            in: "query",
            description: "Only modules with an input or output port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "excludePortType",
            in: "query",
            description:
              "Exclude modules with an input or output port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "hasRequiredInput",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "minPorts",
            in: "query",
            description: "Minimum total ports (inputs plus outputs)",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxPorts",
            in: "query",
            description: "Maximum total ports (inputs plus outputs)",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minInputs",
            in: "query",
            description: "Minimum input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxInputs",
            in: "query",
            description: "Maximum input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minOutputs",
            in: "query",
            description: "Minimum output ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxOutputs",
            in: "query",
            description: "Maximum output ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "version",
            in: "query",
            description: "Exact version match",
            schema: { type: "string" },
          },
          {
            name: "excludeVersion",
            in: "query",
            description: "Exclude modules with this version",
            schema: { type: "string" },
          },
          {
            name: "inputPortType",
            in: "query",
            description: "Only modules with an input port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "excludeInputPortType",
            in: "query",
            description: "Exclude modules with an input port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "outputPortType",
            in: "query",
            description: "Only modules with an output port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "excludeOutputPortType",
            in: "query",
            description: "Exclude modules with an output port of this type",
            schema: { type: "string", enum: ["text", "json"] },
          },
          {
            name: "minRequiredInputs",
            in: "query",
            description: "Minimum required input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxRequiredInputs",
            in: "query",
            description: "Maximum required input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minNameLength",
            in: "query",
            description: "Minimum name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxNameLength",
            in: "query",
            description: "Maximum name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minDescriptionLength",
            in: "query",
            description: "Minimum description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxDescriptionLength",
            in: "query",
            description: "Maximum description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "profile",
            in: "query",
            description: "Composite profile: required-input presence × JSON port presence",
            schema: { type: "string", enum: ["required-json", "required-text", "optional-json", "optional-text"] },
          },
          {
            name: "excludeProfile",
            in: "query",
            description: "Exclude this composite profile",
            schema: { type: "string", enum: ["required-json", "required-text", "optional-json", "optional-text"] },
          },
          {
            name: "minIdLength",
            in: "query",
            description: "Minimum ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxIdLength",
            in: "query",
            description: "Maximum ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minLongestPortNameLength",
            in: "query",
            description: "Minimum longest port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestPortNameLength",
            in: "query",
            description: "Maximum longest port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minOptionalInputs",
            in: "query",
            description: "Minimum optional input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxOptionalInputs",
            in: "query",
            description: "Maximum optional input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minTextPorts",
            in: "query",
            description: "Minimum text ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxTextPorts",
            in: "query",
            description: "Maximum text ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minJsonPorts",
            in: "query",
            description: "Minimum JSON ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxJsonPorts",
            in: "query",
            description: "Maximum JSON ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "shape",
            in: "query",
            description: "Input/output shape: input bucket (none/single/multi) × output bucket",
            schema: { type: "string", enum: ["multi-multi", "multi-single", "multi-none", "single-multi", "single-single", "single-none", "none-multi", "none-single", "none-none"] },
          },
          {
            name: "excludeShape",
            in: "query",
            description: "Exclude this input/output shape",
            schema: { type: "string", enum: ["multi-multi", "multi-single", "multi-none", "single-multi", "single-single", "single-none", "none-multi", "none-single", "none-none"] },
          },
          {
            name: "minTotalPortNameLength",
            in: "query",
            description: "Minimum total port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxTotalPortNameLength",
            in: "query",
            description: "Maximum total port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minTotalPortDescriptionLength",
            in: "query",
            description: "Minimum total port description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxTotalPortDescriptionLength",
            in: "query",
            description: "Maximum total port description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minLongestPortDescriptionLength",
            in: "query",
            description: "Minimum longest port description length in code points (0 when no ports)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestPortDescriptionLength",
            in: "query",
            description: "Maximum longest port description length in code points (0 when no ports)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "detailCategory",
            in: "query",
            description: "Detail category: required-input presence × JSON port presence × text port presence",
            schema: { type: "string", enum: ["required-json-text", "required-json-notext", "required-nojson-text", "required-nojson-notext", "optional-json-text", "optional-json-notext", "optional-nojson-text", "optional-nojson-notext"] },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            description: "Exclude this detail category",
            schema: { type: "string", enum: ["required-json-text", "required-json-notext", "required-nojson-text", "required-nojson-notext", "optional-json-text", "optional-json-notext", "optional-nojson-text", "optional-nojson-notext"] },
          },
          {
            name: "minTotalLength",
            in: "query",
            description: "Minimum total name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 30000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            description: "Maximum total name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 30000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            description: "Minimum longest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestLength",
            in: "query",
            description: "Maximum longest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "extendedCategory",
            in: "query",
            description: "Extended category: detail category × description presence",
            schema: { type: "string", enum: ["required-json-text-described", "required-json-text-plain", "required-json-notext-described", "required-json-notext-plain", "required-nojson-text-described", "required-nojson-text-plain", "required-nojson-notext-described", "required-nojson-notext-plain", "optional-json-text-described", "optional-json-text-plain", "optional-json-notext-described", "optional-json-notext-plain", "optional-nojson-text-described", "optional-nojson-text-plain", "optional-nojson-notext-described", "optional-nojson-notext-plain"] },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            description: "Exclude this extended category",
            schema: { type: "string", enum: ["required-json-text-described", "required-json-text-plain", "required-json-notext-described", "required-json-notext-plain", "required-nojson-text-described", "required-nojson-text-plain", "required-nojson-notext-described", "required-nojson-notext-plain", "optional-json-text-described", "optional-json-text-plain", "optional-json-notext-described", "optional-json-notext-plain", "optional-nojson-text-described", "optional-nojson-text-plain", "optional-nojson-notext-described", "optional-nojson-notext-plain"] },
          },
          {
            name: "idSegments",
            in: "query",
            description: "ID segment count (dot-separated parts)",
            schema: { type: "integer", minimum: 1, maximum: 10 },
          },
          {
            name: "excludeIdSegments",
            in: "query",
            description: "Exclude this ID segment count",
            schema: { type: "integer", minimum: 1, maximum: 10 },
          },
          {
            name: "minShortestLength",
            in: "query",
            description: "Minimum shortest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxShortestLength",
            in: "query",
            description: "Maximum shortest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "registry",
                "relevance",
                "name-asc",
                "name-desc",
                "category",
                "id-asc",
                "id-desc",
                "ports-asc",
                "ports-desc",
                "inputs-asc",
                "inputs-desc",
                "outputs-asc",
                "outputs-desc",
                "category-desc",
                "version-asc",
                "version-desc",
                "name-length-asc",
                "name-length-desc",
                "description-length-asc",
                "description-length-desc",
                "required-inputs-asc",
                "required-inputs-desc",
                "required-first",
                "optional-first",
                "profile",
                "profile-desc",
                "id-length-asc",
                "id-length-desc",
                "longest-port-name-asc",
                "longest-port-name-desc",
                "optional-inputs-asc",
                "optional-inputs-desc",
                "text-ports-asc",
                "text-ports-desc",
                "json-ports-asc",
                "json-ports-desc",
                "shape",
                "shape-desc",
                "total-port-name-asc",
                "total-port-name-desc",
                "total-port-description-asc",
                "total-port-description-desc",
                "longest-port-description-asc",
                "longest-port-description-desc",
                "detail-category",
                "detail-category-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "extended-category",
                "extended-category-desc",
                "id-segments-asc",
                "id-segments-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
          },
        ],
        responses: {
          "200": {
            description:
              "Registered modules (optionally filtered by keyword terms, category, excluded category, port type, excluded port type, required-input presence, version, excluded version, input/output port types and their exclusions, composite profile and its exclusion, input/output shape and its exclusion, detail category (required-input × JSON port × text port presence) and its exclusion, extended category (detail × description presence) and its exclusion, ID segment count and its exclusion, and total/input/output/required-input/optional-input/text/JSON port-count and name/description/ID/longest-port-name/total-port-name/total-port-description/longest-port-description/total/longest/shortest-field length ranges, and sorted; default is registry order) with total, totalAll, per-category/version counts and option counts (profiles, shapes, detailCategories, extendedCategories, idSegments, portTypes, requiredInput, inputPortTypes, outputPortTypes) computed before filtering, and the default recipe",
          },
          "400": { description: "Invalid filter query" },
        },
      },
    },
    "/api/marketplace": {
      get: {
        tags: ["system"],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "input",
                "knowledge",
                "reasoning",
                "transform",
                "control",
                "output",
              ],
            },
          },
          {
            name: "tag",
            in: "query",
            description:
              "Exact tag match; repeat or comma-separate to require all tags",
            schema: { type: "string" },
          },
          {
            name: "source",
            in: "query",
            schema: { type: "string", enum: ["bundled", "external"] },
          },
          {
            name: "available",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "excludeCategory",
            in: "query",
            description: "Exclude entries in this category",
            schema: {
              type: "string",
              enum: [
                "input",
                "knowledge",
                "reasoning",
                "transform",
                "control",
                "output",
              ],
            },
          },
          {
            name: "excludeTag",
            in: "query",
            description:
              "Exclude entries carrying any of these tags; repeat or comma-separate",
            schema: { type: "string" },
          },
          {
            name: "match",
            in: "query",
            description:
              "Keyword target; q is space-separated terms (all must match), \"quoted phrases\", and -term exclusions",
            schema: {
              type: "string",
              enum: [
                "all",
                "name",
                "description",
                "id",
                "category",
                "tag",
                "author",
              ],
            },
          },
          {
            name: "author",
            in: "query",
            description: "Exact author match",
            schema: { type: "string" },
          },
          {
            name: "excludeAuthor",
            in: "query",
            description: "Exclude entries by this author",
            schema: { type: "string" },
          },
          {
            name: "license",
            in: "query",
            description: "Exact license match",
            schema: { type: "string" },
          },
          {
            name: "excludeLicense",
            in: "query",
            description: "Exclude entries with this license",
            schema: { type: "string" },
          },
          {
            name: "hasTags",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "minTags",
            in: "query",
            description: "Minimum tag count",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxTags",
            in: "query",
            description: "Maximum tag count",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minPorts",
            in: "query",
            description: "Minimum total ports (inputs plus outputs)",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxPorts",
            in: "query",
            description: "Maximum total ports (inputs plus outputs)",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "version",
            in: "query",
            description: "Exact version match",
            schema: { type: "string" },
          },
          {
            name: "excludeVersion",
            in: "query",
            description: "Exclude entries with this version",
            schema: { type: "string" },
          },
          {
            name: "excludeSource",
            in: "query",
            description: "Exclude entries from this source",
            schema: { type: "string", enum: ["bundled", "external"] },
          },
          {
            name: "hasModuleId",
            in: "query",
            description: "Only entries linked (or not linked) to a registered module",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "hasRequiredInput",
            in: "query",
            description: "Only entries with (or without) a required input port",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "minInputs",
            in: "query",
            description: "Minimum input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxInputs",
            in: "query",
            description: "Maximum input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minOutputs",
            in: "query",
            description: "Minimum output ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxOutputs",
            in: "query",
            description: "Maximum output ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minRequiredInputs",
            in: "query",
            description: "Minimum required input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxRequiredInputs",
            in: "query",
            description: "Maximum required input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minNameLength",
            in: "query",
            description: "Minimum name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxNameLength",
            in: "query",
            description: "Maximum name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minDescriptionLength",
            in: "query",
            description: "Minimum description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxDescriptionLength",
            in: "query",
            description: "Maximum description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "profile",
            in: "query",
            description: "Composite profile: source × availability",
            schema: { type: "string", enum: ["bundled-available", "bundled-unavailable", "external-available", "external-unavailable"] },
          },
          {
            name: "excludeProfile",
            in: "query",
            description: "Exclude this composite profile",
            schema: { type: "string", enum: ["bundled-available", "bundled-unavailable", "external-available", "external-unavailable"] },
          },
          {
            name: "minIdLength",
            in: "query",
            description: "Minimum ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxIdLength",
            in: "query",
            description: "Maximum ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minAuthorLength",
            in: "query",
            description: "Minimum author length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxAuthorLength",
            in: "query",
            description: "Maximum author length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minLongestTagLength",
            in: "query",
            description: "Minimum longest tag length in code points (0 when untagged)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestTagLength",
            in: "query",
            description: "Maximum longest tag length in code points (0 when untagged)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "minOptionalInputs",
            in: "query",
            description: "Minimum optional input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxOptionalInputs",
            in: "query",
            description: "Maximum optional input ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minTextPorts",
            in: "query",
            description: "Minimum text ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxTextPorts",
            in: "query",
            description: "Maximum text ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "minJsonPorts",
            in: "query",
            description: "Minimum JSON ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "maxJsonPorts",
            in: "query",
            description: "Maximum JSON ports",
            schema: { type: "integer", minimum: 0, maximum: 100 },
          },
          {
            name: "shape",
            in: "query",
            description: "Input/output shape: input bucket (none/single/multi) × output bucket",
            schema: { type: "string", enum: ["multi-multi", "multi-single", "multi-none", "single-multi", "single-single", "single-none", "none-multi", "none-single", "none-none"] },
          },
          {
            name: "excludeShape",
            in: "query",
            description: "Exclude this input/output shape",
            schema: { type: "string", enum: ["multi-multi", "multi-single", "multi-none", "single-multi", "single-single", "single-none", "none-multi", "none-single", "none-none"] },
          },
          {
            name: "minTotalPortNameLength",
            in: "query",
            description: "Minimum total port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxTotalPortNameLength",
            in: "query",
            description: "Maximum total port name length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minTotalPortDescriptionLength",
            in: "query",
            description: "Minimum total port description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxTotalPortDescriptionLength",
            in: "query",
            description: "Maximum total port description length in code points",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minLongestPortDescriptionLength",
            in: "query",
            description: "Minimum longest port description length in code points (0 when no ports)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestPortDescriptionLength",
            in: "query",
            description: "Maximum longest port description length in code points (0 when no ports)",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "detailCategory",
            in: "query",
            description: "Detail category: source × availability × tag presence",
            schema: { type: "string", enum: ["bundled-available-tagged", "bundled-available-untagged", "bundled-unavailable-tagged", "bundled-unavailable-untagged", "external-available-tagged", "external-available-untagged", "external-unavailable-tagged", "external-unavailable-untagged"] },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            description: "Exclude this detail category",
            schema: { type: "string", enum: ["bundled-available-tagged", "bundled-available-untagged", "bundled-unavailable-tagged", "bundled-unavailable-untagged", "external-available-tagged", "external-available-untagged", "external-unavailable-tagged", "external-unavailable-untagged"] },
          },
          {
            name: "minTotalLength",
            in: "query",
            description: "Minimum total name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 30000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            description: "Maximum total name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 30000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            description: "Minimum longest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxLongestLength",
            in: "query",
            description: "Maximum longest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "extendedCategory",
            in: "query",
            description: "Extended category: detail category × linked module presence",
            schema: { type: "string", enum: ["bundled-available-tagged-linked", "bundled-available-tagged-unlinked", "bundled-available-untagged-linked", "bundled-available-untagged-unlinked", "bundled-unavailable-tagged-linked", "bundled-unavailable-tagged-unlinked", "bundled-unavailable-untagged-linked", "bundled-unavailable-untagged-unlinked", "external-available-tagged-linked", "external-available-tagged-unlinked", "external-available-untagged-linked", "external-available-untagged-unlinked", "external-unavailable-tagged-linked", "external-unavailable-tagged-unlinked", "external-unavailable-untagged-linked", "external-unavailable-untagged-unlinked"] },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            description: "Exclude this extended category",
            schema: { type: "string", enum: ["bundled-available-tagged-linked", "bundled-available-tagged-unlinked", "bundled-available-untagged-linked", "bundled-available-untagged-unlinked", "bundled-unavailable-tagged-linked", "bundled-unavailable-tagged-unlinked", "bundled-unavailable-untagged-linked", "bundled-unavailable-untagged-unlinked", "external-available-tagged-linked", "external-available-tagged-unlinked", "external-available-untagged-linked", "external-available-untagged-unlinked", "external-unavailable-tagged-linked", "external-unavailable-tagged-unlinked", "external-unavailable-untagged-linked", "external-unavailable-untagged-unlinked"] },
          },
          {
            name: "idSegments",
            in: "query",
            description: "ID segment count (dot-separated parts)",
            schema: { type: "integer", minimum: 1, maximum: 10 },
          },
          {
            name: "excludeIdSegments",
            in: "query",
            description: "Exclude this ID segment count",
            schema: { type: "integer", minimum: 1, maximum: 10 },
          },
          {
            name: "minShortestLength",
            in: "query",
            description: "Minimum shortest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxShortestLength",
            in: "query",
            description: "Maximum shortest name/description/ID length in code points",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "catalog",
                "relevance",
                "name-asc",
                "name-desc",
                "category",
                "id-asc",
                "id-desc",
                "author-asc",
                "author-desc",
                "tags-asc",
                "tags-desc",
                "ports-asc",
                "ports-desc",
                "category-desc",
                "license-asc",
                "license-desc",
                "version-asc",
                "version-desc",
                "inputs-asc",
                "inputs-desc",
                "outputs-asc",
                "outputs-desc",
                "name-length-asc",
                "name-length-desc",
                "description-length-asc",
                "description-length-desc",
                "required-inputs-asc",
                "required-inputs-desc",
                "available-first",
                "unavailable-first",
                "bundled-first",
                "external-first",
                "linked-first",
                "unlinked-first",
                "profile",
                "profile-desc",
                "id-length-asc",
                "id-length-desc",
                "author-length-asc",
                "author-length-desc",
                "longest-tag-asc",
                "longest-tag-desc",
                "optional-inputs-asc",
                "optional-inputs-desc",
                "text-ports-asc",
                "text-ports-desc",
                "json-ports-asc",
                "json-ports-desc",
                "shape",
                "shape-desc",
                "total-port-name-asc",
                "total-port-name-desc",
                "total-port-description-asc",
                "total-port-description-desc",
                "longest-port-description-asc",
                "longest-port-description-desc",
                "detail-category",
                "detail-category-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "extended-category",
                "extended-category-desc",
                "id-segments-asc",
                "id-segments-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
          },
        ],
        responses: {
          "200": {
            description:
              "Searchable bundled catalog plus validated external catalog metadata when configured, optionally filtered by keyword terms, category, excluded category, tags, excluded tags, source, availability, author, excluded author, license, excluded license, tag presence, version, excluded version, excluded source, linked-module and required-input presence, composite profile and its exclusion, input/output shape and its exclusion, detail category (source × availability × tag presence) and its exclusion, extended category (detail × linked-module presence) and its exclusion, ID segment count and its exclusion, and tag/port/input/output/required-input/optional-input/text/JSON port count and name/description/ID/author/longest-tag/total-port-name/total-port-description/longest-port-description/total/longest/shortest-field length ranges and sorted (default is catalog order), with total, totalAll, per-category/tag/author/license/version counts and option counts (source, available, tags, linked, requiredInput, profiles, shapes, detailCategories, extendedCategories, idSegments) computed before filtering. External code is never fetched or executed; unavailable entries are metadata-only.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/MarketplaceResponse" },
              },
            },
          },
          "400": { description: "Invalid filter query" },
        },
      },
    },
    "/api/auth/register": {
      post: {
        tags: ["auth"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Register" },
            },
          },
        },
        responses: {
          "201": { description: "User and workspace created" },
          "409": { $ref: "#/components/responses/Conflict" },
        },
      },
    },
    "/api/auth/login": {
      post: {
        tags: ["auth"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Login" },
            },
          },
        },
        responses: {
          "200": { description: "Session cookie issued" },
          "401": {
            description:
              "Invalid credentials, or TOTP_REQUIRED when the user has two-factor authentication enabled and totpCode (authenticator code or a single-use recovery code) was not supplied. A wrong totpCode counts toward the login lockout; a missing one does not.",
          },
          "429": {
            description:
              "Login temporarily locked after repeated failures for the same email and source IP (LOGIN_LOCKED, with retryAfterSeconds and Retry-After header). Attempts during the lock do not extend it; it expires automatically. The same response applies to unregistered emails.",
          },
        },
      },
    },
    "/api/auth/logout": {
      post: {
        tags: ["auth"],
        responses: { "204": { description: "Session revoked" } },
      },
    },
    "/api/auth/me": {
      get: {
        tags: ["auth"],
        responses: {
          "200": {
            description:
              "Current user or null; when authenticated with a Bearer API key, apiKey contains the key id, name, prefix, scopes, and rateLimitPerMinute (null when unlimited)",
          },
        },
      },
    },
    "/api/auth/sessions": {
      get: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        responses: {
          "200": {
            description:
              "Own live sessions, newest first, with sessionTtlDays. Cookie session only; API keys cannot manage sessions. Token digests are never included.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["sessions", "sessionTtlDays"],
                  properties: {
                    sessions: {
                      type: "array",
                      items: { $ref: "#/components/schemas/Session" },
                    },
                    sessionTtlDays: { type: "integer", minimum: 1, maximum: 365 },
                  },
                },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/auth/sessions/revoke-others": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        responses: {
          "200": {
            description: "All other own sessions revoked; returns revoked count",
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/auth/sessions/{id}": {
      delete: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: {
          "200": {
            description:
              "Own session revoked. Revoking the current session also clears the cookie.",
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/auth/password": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PasswordChange" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Password changed after verifying the current password; all other sessions are revoked and revokedSessions reports how many",
          },
          "400": { description: "Invalid or unchanged password" },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/auth/totp": {
      get: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        responses: {
          "200": {
            description:
              "Own two-factor authentication status (enabled, enabledAt, recoveryCodesRemaining, setupPending). Cookie session only; the secret and recovery codes are never included.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TotpStatus" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/auth/totp/setup": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TotpSetup" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Enrollment started after verifying the current password. Returns the secret and otpauth URI once; they are not shown again. Login is unaffected until enable succeeds. The pending secret expires in 10 minutes.",
          },
          "400": { description: "Invalid request" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "409": { description: "Two-factor authentication already enabled" },
        },
      },
    },
    "/api/auth/totp/enable": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TotpEnable" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Two-factor authentication enabled after verifying an authenticator code. Returns 10 single-use recovery codes once and revokes all other sessions.",
          },
          "400": { description: "Invalid request" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "409": {
            description: "Already enabled, or no pending enrollment",
          },
        },
      },
    },
    "/api/auth/totp/disable": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TotpConfirm" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Two-factor authentication disabled after verifying the current password and a code (authenticator or recovery). All other sessions are revoked.",
          },
          "400": { description: "Invalid request" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "409": { description: "Two-factor authentication not enabled" },
        },
      },
    },
    "/api/auth/totp/recovery-codes": {
      post: {
        tags: ["auth"],
        security: [{ cookieSession: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TotpConfirm" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Recovery codes regenerated after verifying the current password and a code. Returns the new codes once; previous codes stop working.",
          },
          "400": { description: "Invalid request" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "409": { description: "Two-factor authentication not enabled" },
        },
      },
    },
    "/api/auth/accept-invite": {
      post: {
        tags: ["auth"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/AcceptInvitation" },
            },
          },
        },
        responses: {
          "201": { description: "Invitation accepted" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/workspace": {
      get: {
        tags: ["workspace"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        responses: {
          "200": { description: "Current workspace and role" },
          "401": { $ref: "#/components/responses/Unauthorized" },
        },
      },
    },
    "/api/workspace/members": {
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
              enum: ["all", "name", "email", "domain", "id", "role"],
            },
          },
          {
            name: "role",
            in: "query",
            schema: { type: "string", enum: ["owner", "editor", "viewer"] },
          },
          {
            name: "excludeRole",
            in: "query",
            schema: { type: "string", enum: ["owner", "editor", "viewer"] },
          },
          { name: "domain", in: "query", schema: { type: "string" } },
          { name: "excludeDomain", in: "query", schema: { type: "string" } },
          {
            name: "joinedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "excludeJoinedYear",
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
            name: "joinedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
          },
          {
            name: "excludeJoinedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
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
            name: "privilege",
            in: "query",
            schema: { type: "string", enum: ["manager", "viewer"] },
          },
          {
            name: "excludePrivilege",
            in: "query",
            schema: { type: "string", enum: ["manager", "viewer"] },
          },
          {
            name: "lifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "manager-shared",
                "manager-unique",
                "viewer-shared",
                "viewer-unique",
              ],
            },
          },
          {
            name: "excludeLifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "manager-shared",
                "manager-unique",
                "viewer-shared",
                "viewer-unique",
              ],
            },
          },
          {
            name: "joinedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeJoinedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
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
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-shared",
                "owner-unique",
                "editor-shared",
                "editor-unique",
                "viewer-shared",
                "viewer-unique",
              ],
            },
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-shared",
                "owner-unique",
                "editor-shared",
                "editor-unique",
                "viewer-shared",
                "viewer-unique",
              ],
            },
          },
          {
            name: "joinedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeJoinedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "joinedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeJoinedDay",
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
            schema: { type: "integer", minimum: 0, maximum: 253 },
          },
          {
            name: "maxDomainLabels",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 253 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-shared-multi",
                "owner-shared-single",
                "owner-unique-multi",
                "owner-unique-single",
                "editor-shared-multi",
                "editor-shared-single",
                "editor-unique-multi",
                "editor-unique-single",
                "viewer-shared-multi",
                "viewer-shared-single",
                "viewer-unique-multi",
                "viewer-unique-single",
              ],
            },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-shared-multi",
                "owner-shared-single",
                "owner-unique-multi",
                "owner-unique-single",
                "editor-shared-multi",
                "editor-shared-single",
                "editor-unique-multi",
                "editor-unique-single",
                "viewer-shared-multi",
                "viewer-shared-single",
                "viewer-unique-multi",
                "viewer-unique-single",
              ],
            },
          },
          {
            name: "joinedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeJoinedHour",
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
              enum: [
                "owner-shared-multi-spaced",
                "owner-shared-multi-compact",
                "owner-shared-single-spaced",
                "owner-shared-single-compact",
                "owner-unique-multi-spaced",
                "owner-unique-multi-compact",
                "owner-unique-single-spaced",
                "owner-unique-single-compact",
                "editor-shared-multi-spaced",
                "editor-shared-multi-compact",
                "editor-shared-single-spaced",
                "editor-shared-single-compact",
                "editor-unique-multi-spaced",
                "editor-unique-multi-compact",
                "editor-unique-single-spaced",
                "editor-unique-single-compact",
                "viewer-shared-multi-spaced",
                "viewer-shared-multi-compact",
                "viewer-shared-single-spaced",
                "viewer-shared-single-compact",
                "viewer-unique-multi-spaced",
                "viewer-unique-multi-compact",
                "viewer-unique-single-spaced",
                "viewer-unique-single-compact",
              ],
            },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-shared-multi-spaced",
                "owner-shared-multi-compact",
                "owner-shared-single-spaced",
                "owner-shared-single-compact",
                "owner-unique-multi-spaced",
                "owner-unique-multi-compact",
                "owner-unique-single-spaced",
                "owner-unique-single-compact",
                "editor-shared-multi-spaced",
                "editor-shared-multi-compact",
                "editor-shared-single-spaced",
                "editor-shared-single-compact",
                "editor-unique-multi-spaced",
                "editor-unique-multi-compact",
                "editor-unique-single-spaced",
                "editor-unique-single-compact",
                "viewer-shared-multi-spaced",
                "viewer-shared-multi-compact",
                "viewer-shared-single-spaced",
                "viewer-shared-single-compact",
                "viewer-unique-multi-spaced",
                "viewer-unique-multi-compact",
                "viewer-unique-single-spaced",
                "viewer-unique-single-compact",
              ],
            },
          },
          {
            name: "joinedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeJoinedMinute",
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
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "joined-asc",
                "joined-desc",
                "relevance",
                "name-asc",
                "name-desc",
                "email-asc",
                "email-desc",
                "role",
                "role-desc",
                "domain-asc",
                "domain-desc",
                "name-length-asc",
                "name-length-desc",
                "email-length-asc",
                "email-length-desc",
                "id-asc",
                "id-desc",
                "local-length-asc",
                "local-length-desc",
                "manager-first",
                "viewer-first",
                "joined-month-asc",
                "joined-month-desc",
                "lifecycle",
                "lifecycle-desc",
                "joined-year-month-asc",
                "joined-year-month-desc",
                "id-length-asc",
                "id-length-desc",
                "domain-length-asc",
                "domain-length-desc",
                "category",
                "category-desc",
                "joined-weekday-asc",
                "joined-weekday-desc",
                "joined-day-asc",
                "joined-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "domain-labels-asc",
                "domain-labels-desc",
                "detail-category",
                "detail-category-desc",
                "joined-hour-asc",
                "joined-hour-desc",
                "combined-length-asc",
                "combined-length-desc",
                "shortest-length-asc",
                "shortest-length-desc",
                "extended-category",
                "extended-category-desc",
                "joined-minute-asc",
                "joined-minute-desc",
                "length-spread-asc",
                "length-spread-desc",
              ],
            },
          },
          {
            name: "joinedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "joinedTo",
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
              "Workspace members (optionally filtered by keyword terms with quoted phrases and -term exclusions, search target, role, excluded role, email domain, excluded domain, joined year, excluded joined year, name length range, joined month, excluded joined month, email and local-part length ranges, privilege group (manager is owner/editor), excluded privilege group, combined group (privilege group by shared email domain), excluded combined group, joined year-month (UTC), excluded joined year-month, ID and domain length ranges, category (role by shared email domain), excluded category, joined weekday (UTC, 0=Sunday), excluded joined weekday, joined day (UTC), excluded joined day, total name and email length, longest field length, domain label count ranges, detail category (role by shared email domain by domain shape: multi is three or more labels, single is two or fewer), excluded detail category, joined hour (UTC), excluded joined hour, combined name, email, and ID length and shortest field length ranges, extended category (detail category by whether the name contains whitespace), excluded extended category, joined minute (UTC), excluded joined minute, field length spread (longest minus shortest) range, and joined period and sorted; default is joined ascending) with total, totalAll, and per-role, per-domain, per-joined-year, per-joined-month, per-privilege-group, per-combined-group, per-joined-year-month, per-category, per-joined-weekday, per-joined-day, per-detail-category, per-joined-hour, per-extended-category, and per-joined-minute counts computed before filtering",
          },
          "400": { description: "Invalid filter query" },
        },
      },
    },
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
              "Pending and expired invitations (owner only; a Bearer API key needs the admin scope), optionally filtered by keyword terms with quoted phrases and -term exclusions, search target, role, excluded role, status, excluded status, email domain, excluded domain, created year (UTC), excluded created year, name length range, combined role/status state, excluded combined state, expiry year (UTC), excluded expiry year, email length range, validity period in days, creation-time record, record category (status combined with creation-time record) and excluded record category, created month and excluded created month, expiry month and excluded expiry month (UTC, YYYY-MM), local-part and domain length ranges, state category (role combined with status and creation-time record) and excluded state category, created weekday and excluded created weekday, expiry weekday and excluded expiry weekday, created day and excluded created day, expiry day and excluded expiry day (UTC), combined name-and-email length, longest-field (name, local part, or domain) length, and domain label count ranges, detail category (role combined with status, creation-time record, and domain shape) and excluded detail category, created hour and excluded created hour, expiry hour and excluded expiry hour (UTC), combined name, local-part, and domain length and shortest-field length ranges, extended category (detail category combined with name spacing) and excluded extended category, created minute and excluded created minute, expiry minute and excluded expiry minute (UTC), and longest-to-shortest field length spread range, created period, and expiry period and sorted (default is created ascending, invitations without a recorded creation time last, including in validity, created-month, created-weekday, created-day, created-hour, and created-minute orders), with total, totalAll, and per-role, per-status, per-domain, creation-record, per-created-year, per-combined-state, per-record-category, per-created-month, per-expiry-month, per-expiry-year, per-state-category, per-created-weekday, per-expiry-weekday, per-created-day, per-expiry-day, per-detail-category, per-created-hour, per-expiry-hour, per-extended-category, per-created-minute, and per-expiry-minute counts computed before filtering. Invitation tokens and their digests are never included.",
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
              "API key metadata including scopes and rateLimitPerMinute (owner only; a Bearer API key needs the admin scope), optionally filtered by keyword (multiple terms, quoted phrases, and -term exclusion, with a selectable match target), scope, excluded scope, status, rate-limit presence and value range, usage presence, last-used period, created year and excluded created year (UTC), scope-count range, name-length range, revoked period, lifecycle (status combined with usage) and excluded lifecycle, access level (strongest granted scope) and excluded access level, last-used year and excluded last-used year, revoked year and excluded revoked year (UTC), category (status combined with rate-limit presence) and excluded category, created month and excluded created month, last-used month and excluded last-used month, revoked month and excluded revoked month (UTC, YYYY-MM), prefix-length and ID-length ranges, state category (access level combined with usage) and excluded state category, created weekday and excluded created weekday, created day and excluded created day (UTC), combined name-and-prefix length, longest-field (name, prefix, or ID) length, total scope-name length, detail category (status combined with access level and rate-limit presence) and excluded detail category, created hour and excluded created hour (UTC), combined name, prefix, and ID length and shortest-field length ranges, extended category (detail category combined with usage) and excluded extended category, created minute and excluded created minute (UTC), and longest-to-shortest field length spread range, and created period and sorted (default is created ascending; relevance, rate-limit, scope-count, prefix, name-length, revoked/active-first, ID, revoked-date, lifecycle, access-level, category, created-month, prefix-length, ID-length, state-category, created-weekday, created-day, combined-length, longest-field-length, total-scope-name-length, detail-category, created-hour, combined-length-including-ID, shortest-field-length, extended-category, created-minute, and length-spread orders are also available, with unlimited, unused, and unrevoked keys last in their orders), with total, totalAll, and per-scope, per-status, per-rate-limit, per-usage, per-created-year, per-lifecycle, per-access-level, per-last-used-year, per-revoked-year, per-category, per-created-month, per-last-used-month, per-revoked-month, per-state-category, per-created-weekday, per-created-day, per-detail-category, per-created-hour, per-extended-category, and per-created-minute counts computed before filtering. Keys issued before scopes existed report all scopes, and keys without a rate limit report rateLimitPerMinute as null. Secret key values are never included.",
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
    "/api/workspace/audit-log": {
      get: {
        tags: ["workspace"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description:
              "Keyword terms matched against action, actor, target, detail, and entry id. Space-separated terms must all match, \"quoted phrases\" match as-is, and -term excludes matches",
          },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "action", "actor", "target", "detail", "id"],
            },
            description: "Keyword match target (default all)",
          },
          {
            name: "actorId",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Exact operator user id",
          },
          {
            name: "actor",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Keyword matched against operator id, name, and role",
          },
          {
            name: "excludeActor",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Operator keyword to exclude",
          },
          {
            name: "actorRole",
            in: "query",
            schema: {
              type: "string",
              enum: ["owner", "editor", "viewer", "local"],
            },
            description: "Operator role; local means no signed-in operator",
          },
          {
            name: "excludeActorRole",
            in: "query",
            schema: {
              type: "string",
              enum: ["owner", "editor", "viewer", "local"],
            },
            description: "Operator role to exclude",
          },
          {
            name: "actionGroup",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "trigger",
                "schedule",
                "backup",
                "recipe",
                "session",
                "auth",
              ],
            },
            description: "Action category (prefix before the dot)",
          },
          {
            name: "excludeActionGroup",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "trigger",
                "schedule",
                "backup",
                "recipe",
                "session",
                "auth",
              ],
            },
            description: "Action category to exclude",
          },
          {
            name: "scope",
            in: "query",
            schema: { type: "string", enum: ["workspace", "local"] },
            description:
              "Workspace entries only, or local-operation entries only",
          },
          {
            name: "excludeScope",
            in: "query",
            schema: { type: "string", enum: ["workspace", "local"] },
            description: "Record scope to exclude",
          },
          {
            name: "createdYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Entry year in UTC",
          },
          {
            name: "excludeCreatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Entry year in UTC to exclude",
          },
          {
            name: "recordKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-complete",
                "workspace-partial",
                "workspace-bare",
                "local-complete",
                "local-partial",
                "local-bare",
              ],
            },
            description:
              "Combined record scope and target/detail completeness",
          },
          {
            name: "excludeRecordKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-complete",
                "workspace-partial",
                "workspace-bare",
                "local-complete",
                "local-partial",
                "local-bare",
              ],
            },
            description: "Combined record kind to exclude",
          },
          {
            name: "createdMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Entry month in UTC",
          },
          {
            name: "excludeCreatedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Entry month in UTC to exclude",
          },
          {
            name: "createdWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Entry weekday in UTC (0 is Sunday)",
          },
          {
            name: "excludeCreatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Entry weekday in UTC to exclude (0 is Sunday)",
          },
          {
            name: "hasActor",
            in: "query",
            schema: { type: "string", enum: ["yes", "no"] },
            description: "Whether the entry has a signed-in operator",
          },
          {
            name: "minActorNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Minimum operator name length in code points (no operator counts as 0)",
          },
          {
            name: "maxActorNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Maximum operator name length in code points (no operator counts as 0)",
          },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-complete",
                "owner-partial",
                "owner-bare",
                "editor-complete",
                "editor-partial",
                "editor-bare",
                "viewer-complete",
                "viewer-partial",
                "viewer-bare",
                "local-complete",
                "local-partial",
                "local-bare",
              ],
            },
            description: "Operator category combining operator role (local means no signed-in operator) and target/detail completeness",
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "owner-complete",
                "owner-partial",
                "owner-bare",
                "editor-complete",
                "editor-partial",
                "editor-bare",
                "viewer-complete",
                "viewer-partial",
                "viewer-bare",
                "local-complete",
                "local-partial",
                "local-bare",
              ],
            },
            description: "Operator category to exclude",
          },
          {
            name: "createdYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Entry year and month in UTC (YYYY-MM)",
          },
          {
            name: "excludeCreatedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Entry year and month in UTC to exclude (YYYY-MM)",
          },
          {
            name: "createdDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Entry day of month in UTC",
          },
          {
            name: "excludeCreatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Entry day of month in UTC to exclude",
          },
          {
            name: "minIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum entry id length in code points",
          },
          {
            name: "maxIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Maximum entry id length in code points",
          },
          {
            name: "minActorIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum operator id length in code points (no operator counts as 0)",
          },
          {
            name: "maxActorIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Maximum operator id length in code points (no operator counts as 0)",
          },
          {
            name: "minActionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum action name length in code points",
          },
          {
            name: "maxActionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Maximum action name length in code points",
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-owner-complete",
                "workspace-owner-partial",
                "workspace-owner-bare",
                "workspace-editor-complete",
                "workspace-editor-partial",
                "workspace-editor-bare",
                "workspace-viewer-complete",
                "workspace-viewer-partial",
                "workspace-viewer-bare",
                "workspace-local-complete",
                "workspace-local-partial",
                "workspace-local-bare",
                "local-owner-complete",
                "local-owner-partial",
                "local-owner-bare",
                "local-editor-complete",
                "local-editor-partial",
                "local-editor-bare",
                "local-viewer-complete",
                "local-viewer-partial",
                "local-viewer-bare",
                "local-local-complete",
                "local-local-partial",
                "local-local-bare"
              ],
            },
            description: "Detail category combining record scope, operator role (local means no signed-in operator), and target/detail completeness",
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-owner-complete",
                "workspace-owner-partial",
                "workspace-owner-bare",
                "workspace-editor-complete",
                "workspace-editor-partial",
                "workspace-editor-bare",
                "workspace-viewer-complete",
                "workspace-viewer-partial",
                "workspace-viewer-bare",
                "workspace-local-complete",
                "workspace-local-partial",
                "workspace-local-bare",
                "local-owner-complete",
                "local-owner-partial",
                "local-owner-bare",
                "local-editor-complete",
                "local-editor-partial",
                "local-editor-bare",
                "local-viewer-complete",
                "local-viewer-partial",
                "local-viewer-bare",
                "local-local-complete",
                "local-local-partial",
                "local-local-bare"
              ],
            },
            description: "Detail category to exclude",
          },
          {
            name: "createdHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Entry hour in UTC",
          },
          {
            name: "excludeCreatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Entry hour in UTC to exclude",
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
            description: "Minimum total length of entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
            description: "Maximum total length of entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum longest item length among entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Maximum longest item length among entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "extendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-owner-complete",
                "workspace-owner-target-only",
                "workspace-owner-detail-only",
                "workspace-owner-bare",
                "workspace-editor-complete",
                "workspace-editor-target-only",
                "workspace-editor-detail-only",
                "workspace-editor-bare",
                "workspace-viewer-complete",
                "workspace-viewer-target-only",
                "workspace-viewer-detail-only",
                "workspace-viewer-bare",
                "workspace-local-complete",
                "workspace-local-target-only",
                "workspace-local-detail-only",
                "workspace-local-bare",
                "local-owner-complete",
                "local-owner-target-only",
                "local-owner-detail-only",
                "local-owner-bare",
                "local-editor-complete",
                "local-editor-target-only",
                "local-editor-detail-only",
                "local-editor-bare",
                "local-viewer-complete",
                "local-viewer-target-only",
                "local-viewer-detail-only",
                "local-viewer-bare",
                "local-local-complete",
                "local-local-target-only",
                "local-local-detail-only",
                "local-local-bare"
              ],
            },
            description: "Extended category combining record scope, operator role (local means no signed-in operator), and target/detail presence",
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "workspace-owner-complete",
                "workspace-owner-target-only",
                "workspace-owner-detail-only",
                "workspace-owner-bare",
                "workspace-editor-complete",
                "workspace-editor-target-only",
                "workspace-editor-detail-only",
                "workspace-editor-bare",
                "workspace-viewer-complete",
                "workspace-viewer-target-only",
                "workspace-viewer-detail-only",
                "workspace-viewer-bare",
                "workspace-local-complete",
                "workspace-local-target-only",
                "workspace-local-detail-only",
                "workspace-local-bare",
                "local-owner-complete",
                "local-owner-target-only",
                "local-owner-detail-only",
                "local-owner-bare",
                "local-editor-complete",
                "local-editor-target-only",
                "local-editor-detail-only",
                "local-editor-bare",
                "local-viewer-complete",
                "local-viewer-target-only",
                "local-viewer-detail-only",
                "local-viewer-bare",
                "local-local-complete",
                "local-local-target-only",
                "local-local-detail-only",
                "local-local-bare"
              ],
            },
            description: "Extended category to exclude",
          },
          {
            name: "createdMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
            description: "Entry minute in UTC",
          },
          {
            name: "excludeCreatedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
            description: "Entry minute in UTC to exclude",
          },
          {
            name: "minShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum shortest item length among entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "maxShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Maximum shortest item length among entry id, operator id (no operator counts as 0), and action in code points",
          },
          {
            name: "target",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Keyword matched against the target identifier",
          },
          {
            name: "excludeTarget",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Target keyword to exclude",
          },
          {
            name: "detail",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Keyword matched against the detail text only",
          },
          {
            name: "excludeDetail",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description: "Detail keyword to exclude",
          },
          {
            name: "minTargetLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Minimum target length in code points (missing target counts as 0)",
          },
          {
            name: "maxTargetLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Maximum target length in code points (missing target counts as 0)",
          },
          {
            name: "minDetailLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Minimum detail length in code points (missing detail counts as 0)",
          },
          {
            name: "maxDetailLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Maximum detail length in code points (missing detail counts as 0)",
          },
          {
            name: "hasTarget",
            in: "query",
            schema: { type: "string", enum: ["yes", "no"] },
            description: "Whether the entry has a target identifier",
          },
          {
            name: "hasDetail",
            in: "query",
            schema: { type: "string", enum: ["yes", "no"] },
            description: "Whether the entry has detail text",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "order",
            in: "query",
            schema: {
              type: "string",
              enum: ["newest", "oldest"],
              default: "newest",
            },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "relevance",
                "action-asc",
                "action-desc",
                "actor-asc",
                "actor-desc",
                "target-asc",
                "target-desc",
                "detail-asc",
                "detail-desc",
                "target-length-asc",
                "target-length-desc",
                "detail-length-asc",
                "detail-length-desc",
                "workspace-first",
                "local-first",
                "record-kind",
                "record-kind-desc",
                "actor-length-asc",
                "actor-length-desc",
                "id-asc",
                "id-desc",
                "category",
                "category-desc",
                "created-year-month-asc",
                "created-year-month-desc",
                "created-day-asc",
                "created-day-desc",
                "id-length-asc",
                "id-length-desc",
                "actor-id-length-asc",
                "actor-id-length-desc",
                "action-length-asc",
                "action-length-desc",
                "detail-category",
                "detail-category-desc",
                "created-hour-asc",
                "created-hour-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "extended-category",
                "extended-category-desc",
                "created-minute-asc",
                "created-minute-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
            description:
              "Sort by relevance, action, actor name (local operations last), target or detail (entries without one last), target/detail length, record scope, combined record kind, actor name length, entry id, operator category, entry year-month, day, hour, or minute (unreadable dates last), entry id, operator id, or action length, detail or extended category, or total, longest, or shortest item length; takes precedence over order, ties fall back to newest first",
          },
          {
            name: "action",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member.invited",
                "member.joined",
                "member.role_changed",
                "member.removed",
                "api_key.created",
                "api_key.revoked",
                "trigger.created",
                "trigger.revoked",
                "schedule.created",
                "schedule.updated",
                "schedule.deleted",
                "backup.exported",
                "backup.restored",
                "recipe.deleted",
                "recipe.restored",
                "recipe.duplicated",
                "recipe.pinned",
                "recipe.unpinned",
                "recipe.exported",
                "recipe.imported",
                "session.revoked",
                "member.password_changed",
                "auth.login_locked",
                "member.totp_enabled",
                "member.totp_disabled",
                "member.totp_recovery_regenerated",
                "member.totp_recovery_used",
              ],
            },
            description: "Filter by management action kind",
          },
          {
            name: "excludeAction",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member.invited",
                "member.joined",
                "member.role_changed",
                "member.removed",
                "api_key.created",
                "api_key.revoked",
                "trigger.created",
                "trigger.revoked",
                "schedule.created",
                "schedule.updated",
                "schedule.deleted",
                "backup.exported",
                "backup.restored",
                "recipe.deleted",
                "recipe.restored",
                "recipe.duplicated",
                "recipe.pinned",
                "recipe.unpinned",
                "recipe.exported",
                "recipe.imported",
                "session.revoked",
                "member.password_changed",
                "auth.login_locked",
                "member.totp_enabled",
                "member.totp_disabled",
                "member.totp_recovery_regenerated",
                "member.totp_recovery_used",
              ],
            },
            description: "Management action kind to exclude",
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 200 },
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
              "Audit log of management actions (owner only), searchable by multi-term keyword with match target, operator, action or action group and their exclusions, record scope and its exclusion, entry year and its exclusion, combined record kind and its exclusion, entry month/weekday and their exclusions, operator presence and operator name length range, operator category and its exclusion, entry year-month/day and their exclusions, entry id, operator id, and action length ranges, target, detail and their excluded keywords, target/detail length ranges, target/detail presence, and period; newest first by default, or sorted by relevance, action, actor name, target, detail, target/detail length, record scope, combined record kind, actor name length, entry id, operator category, entry year-month or day, or entry id, operator id, or action length. The response also carries totalAll and per-option counts (including record scopes, entry years, record kinds, entry months/weekdays, operator presence, operator categories, and entry year-months/days) counted before filtering. Conflicting filter/exclusion combinations are rejected with 400. Only the latest 1000 entries are kept, and search covers retained entries only. Secrets such as tokens and passwords are never recorded.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuditLog" },
              },
            },
          },
          "400": { description: "Invalid query" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/workspace/usage": {
      get: {
        tags: ["workspace"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 200 },
            description:
              "Keyword terms matched against recipe id, actor kind, id, name, public prefix, role, status, and mode. Space-separated terms must all match, \"quoted phrases\" match as-is, and -term excludes matches",
          },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "name", "prefix", "id", "recipe", "role"],
            },
            description: "Keyword match target (default all)",
          },
          {
            name: "actorKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "webhook",
                "schedule",
                "anonymous",
                "unknown",
              ],
            },
          },
          {
            name: "excludeActorKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "webhook",
                "schedule",
                "anonymous",
                "unknown",
              ],
            },
          },
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["success", "failed"] },
          },
          {
            name: "mode",
            in: "query",
            schema: { type: "string", enum: ["demo", "llm"] },
          },
          {
            name: "recipeId",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 200 },
          },
          {
            name: "source",
            in: "query",
            schema: {
              type: "string",
              enum: ["direct", "webhook", "schedule"],
            },
          },
          {
            name: "errorCode",
            in: "query",
            schema: {
              type: "string",
              enum: ["TIMEOUT", "CONCURRENCY_LIMIT"],
            },
          },
          {
            name: "moduleId",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 200 },
            description: "Only count runs that used this module",
          },
          {
            name: "minTotal",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description:
              "Minimum aggregated run count for member and API key entries",
          },
          {
            name: "maxTotal",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description:
              "Maximum aggregated run count for member and API key entries",
          },
          {
            name: "excludeStatus",
            in: "query",
            schema: { type: "string", enum: ["success", "failed"] },
          },
          {
            name: "excludeMode",
            in: "query",
            schema: { type: "string", enum: ["demo", "llm"] },
          },
          {
            name: "excludeRecipeId",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 200 },
          },
          {
            name: "excludeSource",
            in: "query",
            schema: {
              type: "string",
              enum: ["direct", "webhook", "schedule"],
            },
          },
          {
            name: "excludeModuleId",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 200 },
          },
          {
            name: "role",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 100 },
          },
          {
            name: "excludeRole",
            in: "query",
            schema: { type: "string", minLength: 1, maxLength: 100 },
          },
          {
            name: "hasError",
            in: "query",
            schema: { type: "boolean" },
          },
          {
            name: "hasRecipeVersion",
            in: "query",
            schema: { type: "boolean" },
          },
          {
            name: "recipeVersion",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000000 },
          },
          {
            name: "minFailed",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxFailed",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minSuccessRate",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
            description: "Minimum aggregated success rate in percent",
          },
          {
            name: "maxSuccessRate",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
            description: "Maximum aggregated success rate in percent",
          },
          {
            name: "minAverageDurationMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "maxAverageDurationMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "outcome",
            in: "query",
            schema: {
              type: "string",
              enum: ["all-success", "mixed", "all-failed"],
            },
            description:
              "Aggregated outcome group of member and API key entries",
          },
          {
            name: "excludeOutcome",
            in: "query",
            schema: {
              type: "string",
              enum: ["all-success", "mixed", "all-failed"],
            },
          },
          {
            name: "lastRunYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Aggregated last run year (UTC)",
          },
          {
            name: "excludeLastRunYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "minSuccess",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxSuccess",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum entry name length in code points",
          },
          {
            name: "maxNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "all-success-llm-only",
                "all-success-mixed-mode",
                "all-success-demo-only",
                "mixed-llm-only",
                "mixed-mixed-mode",
                "mixed-demo-only",
                "all-failed-llm-only",
                "all-failed-mixed-mode",
                "all-failed-demo-only",
              ],
            },
            description:
              "Aggregated combined group (outcome group by mode composition) of member and API key entries",
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "all-success-llm-only",
                "all-success-mixed-mode",
                "all-success-demo-only",
                "mixed-llm-only",
                "mixed-mixed-mode",
                "mixed-demo-only",
                "all-failed-llm-only",
                "all-failed-mixed-mode",
                "all-failed-demo-only",
              ],
            },
          },
          {
            name: "lastRunMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Aggregated last run month (UTC, YYYY-MM)",
          },
          {
            name: "excludeLastRunMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "minIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description: "Minimum entry ID length in code points",
          },
          {
            name: "maxIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "minLlmShare",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
            description: "Minimum aggregated LLM share in percent",
          },
          {
            name: "maxLlmShare",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
            description: "Maximum aggregated LLM share in percent",
          },
          {
            name: "stateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "clean-llm-multiple",
                "clean-llm-single",
                "clean-demo-multiple",
                "clean-demo-single",
                "failed-llm-multiple",
                "failed-llm-single",
                "failed-demo-multiple",
                "failed-demo-single",
              ],
            },
            description:
              "Aggregated detailed state category (failure presence by LLM use by run volume) of member and API key entries",
          },
          {
            name: "excludeStateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "clean-llm-multiple",
                "clean-llm-single",
                "clean-demo-multiple",
                "clean-demo-single",
                "failed-llm-multiple",
                "failed-llm-single",
                "failed-demo-multiple",
                "failed-demo-single",
              ],
            },
          },
          {
            name: "lastRunWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Aggregated last run weekday (UTC, 0=Sunday)",
          },
          {
            name: "excludeLastRunWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "lastRunDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Aggregated last run day of month (UTC)",
          },
          {
            name: "excludeLastRunDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
            description:
              "Minimum combined name, ID, and role or public-prefix length in code points",
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Minimum longest field (name, ID, or role or public prefix) length in code points",
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "minLlmCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description: "Minimum aggregated LLM run count",
          },
          {
            name: "maxLlmCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minDemoCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description: "Minimum aggregated demo run count",
          },
          {
            name: "maxDemoCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member-clean-llm-multiple",
                "member-clean-llm-single",
                "member-clean-demo-multiple",
                "member-clean-demo-single",
                "member-failed-llm-multiple",
                "member-failed-llm-single",
                "member-failed-demo-multiple",
                "member-failed-demo-single",
                "api-key-clean-llm-multiple",
                "api-key-clean-llm-single",
                "api-key-clean-demo-multiple",
                "api-key-clean-demo-single",
                "api-key-failed-llm-multiple",
                "api-key-failed-llm-single",
                "api-key-failed-demo-multiple",
                "api-key-failed-demo-single",
              ],
            },
            description:
              "Aggregated detailed category (actor kind by failure presence, LLM use, and run volume)",
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member-clean-llm-multiple",
                "member-clean-llm-single",
                "member-clean-demo-multiple",
                "member-clean-demo-single",
                "member-failed-llm-multiple",
                "member-failed-llm-single",
                "member-failed-demo-multiple",
                "member-failed-demo-single",
                "api-key-clean-llm-multiple",
                "api-key-clean-llm-single",
                "api-key-clean-demo-multiple",
                "api-key-clean-demo-single",
                "api-key-failed-llm-multiple",
                "api-key-failed-llm-single",
                "api-key-failed-demo-multiple",
                "api-key-failed-demo-single",
              ],
            },
            description: "Exclude this aggregated detailed category",
          },
          {
            name: "lastRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Aggregated last run hour (UTC)",
          },
          {
            name: "excludeLastRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "firstRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Aggregated first run hour (UTC)",
          },
          {
            name: "excludeFirstRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "minShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
            description:
              "Minimum shortest field length among name, ID, and role or public prefix (code points)",
          },
          {
            name: "maxShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "relevance",
                "total-desc",
                "total-asc",
                "name-asc",
                "name-desc",
                "success-rate-desc",
                "success-rate-asc",
                "duration-desc",
                "duration-asc",
                "last-run-desc",
                "last-run-asc",
                "failed-desc",
                "failed-asc",
                "success-desc",
                "success-asc",
                "llm-desc",
                "llm-asc",
                "demo-desc",
                "demo-asc",
                "outcome",
                "outcome-desc",
                "name-length-asc",
                "name-length-desc",
                "llm-share-desc",
                "llm-share-asc",
                "category",
                "category-desc",
                "last-run-month-asc",
                "last-run-month-desc",
                "id-length-asc",
                "id-length-desc",
                "state-category",
                "state-category-desc",
                "last-run-weekday-asc",
                "last-run-weekday-desc",
                "last-run-day-asc",
                "last-run-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "detail-category",
                "detail-category-desc",
                "last-run-hour-asc",
                "last-run-hour-desc",
                "first-run-hour-asc",
                "first-run-hour-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
            description:
              "Sort order for member and API key entries (default total-desc)",
          },
          {
            name: "from",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only count runs at or after this time",
          },
          {
            name: "to",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only count runs at or before this time",
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000 },
            description:
              "Maximum member and API key entries returned (applied to each list)",
          },
          {
            name: "offset",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
            description:
              "Entries to skip in each of the member and API key lists",
          },
        ],
        responses: {
          "200": {
            description:
              "Usage summary aggregated from run history, per member and per API key (owner only), optionally filtered by keyword (multiple terms, quoted phrases, and -term exclusion, with a selectable match target), actor kind and its exclusion, status, mode, recipe, source, and module used and their exclusions, role and excluded role, error kind, error-text and recipe-version presence, recipe version, aggregated run-count, failure-count, success-rate (percent), and average-duration ranges, aggregated outcome group and its exclusion, last run year (UTC) and its exclusion, success-count and entry name-length (code points) ranges, aggregated combined group (outcome group by mode composition) and its exclusion, last run month (UTC) and its exclusion, entry ID-length (code points) and LLM-share (percent) ranges, aggregated detailed state category (failure presence by LLM use by run volume) and its exclusion, last run weekday (UTC, 0=Sunday) and its exclusion, last run day (UTC) and its exclusion, combined name, ID, and role or public-prefix length and longest-field length (code points) ranges, LLM and demo run-count ranges, aggregated detailed category (actor kind by detailed state category) and its exclusion, last and first run hour (UTC) and their exclusions, shortest-field length (code points) range, and period and sorted (default is most runs first; relevance, failure/success-count, mode-count, outcome-group, name-length, LLM-share, combined-group, last-run-month, ID-length, detailed-state-category, last-run-weekday, last-run-day, combined-length, longest-field-length, detailed-category, last-run-hour, first-run-hour, and shortest-field-length orders are also available). Counts for filter choices are computed within the period before the other filters. Runs record only actor identifiers (id, name, prefix); secrets are never recorded. Runs without attribution (webhook, schedule, anonymous, or legacy records) are reported separately as unattributed.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["usage"],
                  properties: {
                    usage: { $ref: "#/components/schemas/UsageSummary" },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid query" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/workspace/backup": {
      get: {
        tags: ["workspace"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        responses: {
          "200": {
            description:
              "Workspace backup JSON download (owner only). Contains recipes with version history, schedules, run history, and member metadata; secrets (passwords, sessions, invitations, API keys, webhook trigger tokens) are never included.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WorkspaceBackup" },
              },
            },
          },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
        },
      },
    },
    "/api/workspace/restore": {
      post: {
        tags: ["workspace"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          {
            name: "mode",
            in: "query",
            schema: { type: "string", enum: ["skip", "overwrite"] },
            description:
              "Conflict handling for existing IDs. skip (default) keeps existing records; overwrite replaces them. Imported schedules are always disabled.",
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/WorkspaceBackup" },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Restore report with imported/overwritten/skipped counts per kind and rejected items (owner only). Members are not restored because backups carry no passwords.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/WorkspaceRestore" },
              },
            },
          },
          "400": { description: "Invalid backup format or mode" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "413": { description: "Backup exceeds the 5MB limit" },
        },
      },
    },
    "/api/recipes": {
      get: {
        tags: ["recipes"],
        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string", maxLength: 200 },
            description:
              "Keyword terms matched against id, name, description, tags, module ids, and node settings. Space-separated terms must all match, \"quoted phrases\" match as-is, and -term excludes matches",
          },
          {
            name: "tag",
            in: "query",
            schema: { type: "string", maxLength: 500 },
            description:
              "Tag exact match; comma-separated or repeated, all must match",
          },
          {
            name: "pinned",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
            description:
              "Filter by workspace-shared favorite (pin). Pinned recipes sort first by default",
          },
          {
            name: "moduleId",
            in: "query",
            schema: { type: "string", maxLength: 120 },
            description: "Only recipes using this module",
          },
          {
            name: "excludeModuleId",
            in: "query",
            schema: { type: "string", maxLength: 120 },
            description: "Exclude recipes using this module",
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "pinned",
                "relevance",
                "updated-desc",
                "updated-asc",
                "created-desc",
                "created-asc",
                "name-asc",
                "name-desc",
                "steps-asc",
                "steps-desc",
                "version-desc",
                "version-asc",
                "tags-asc",
                "tags-desc",
                "modules-asc",
                "modules-desc",
                "timeout-asc",
                "timeout-desc",
                "name-length-asc",
                "name-length-desc",
                "description-length-asc",
                "description-length-desc",
                "id-asc",
                "id-desc",
                "history-asc",
                "history-desc",
                "pinned-at-desc",
                "pinned-at-asc",
                "unpinned-first",
                "lifecycle",
                "lifecycle-desc",
                "id-length-asc",
                "id-length-desc",
                "longest-tag-asc",
                "longest-tag-desc",
                "config-nodes-asc",
                "config-nodes-desc",
                "restore-count-asc",
                "restore-count-desc",
                "category",
                "category-desc",
                "created-year-month-asc",
                "created-year-month-desc",
                "updated-year-month-asc",
                "updated-year-month-desc",
                "created-weekday-asc",
                "created-weekday-desc",
                "updated-weekday-asc",
                "updated-weekday-desc",
                "longest-module-id-asc",
                "longest-module-id-desc",
                "total-tag-length-asc",
                "total-tag-length-desc",
                "config-length-asc",
                "config-length-desc",
                "detail-category",
                "detail-category-desc",
                "created-day-asc",
                "created-day-desc",
                "updated-day-asc",
                "updated-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "extended-category",
                "extended-category-desc",
                "created-hour-asc",
                "created-hour-desc",
                "updated-hour-asc",
                "updated-hour-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
            description:
              "Sort order (default pinned: favorites first, then newest update; relevance scores keyword matches; pinned-at orders put recipes without a pin date last)",
          },
          {
            name: "updatedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only recipes updated at or after this time",
          },
          {
            name: "updatedTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only recipes updated at or before this time",
          },
          {
            name: "minSteps",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Minimum number of steps (nodes)",
          },
          {
            name: "maxSteps",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Maximum number of steps (nodes)",
          },
          {
            name: "hasTags",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
            description: "Filter by whether the recipe has any tag",
          },
          {
            name: "timeout",
            in: "query",
            schema: { type: "string", enum: ["set", "unlimited", "default"] },
            description:
              "Filter by timeout setting: set, unlimited (0), or server default (unset)",
          },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "all",
                "name",
                "description",
                "tag",
                "module",
                "id",
                "config",
              ],
            },
            description: "Keyword target (default all, including node settings)",
          },
          {
            name: "excludeTag",
            in: "query",
            schema: { type: "string", maxLength: 500 },
            description:
              "Exclude recipes having any of these tags; comma-separated or repeated",
          },
          {
            name: "createdFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only recipes created at or after this time",
          },
          {
            name: "createdTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
            description: "Only recipes created at or before this time",
          },
          {
            name: "minVersion",
            in: "query",
            schema: { type: "integer", minimum: 1 },
            description: "Minimum current version",
          },
          {
            name: "maxVersion",
            in: "query",
            schema: { type: "integer", minimum: 1 },
            description: "Maximum current version",
          },
          {
            name: "hasDescription",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
            description: "Filter by whether the recipe has a description",
          },
          {
            name: "minTags",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10 },
            description: "Minimum number of tags",
          },
          {
            name: "maxTags",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10 },
            description: "Maximum number of tags",
          },
          {
            name: "minModules",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Minimum number of distinct modules used",
          },
          {
            name: "maxModules",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Maximum number of distinct modules used",
          },
          {
            name: "minTimeoutMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3600000 },
            description:
              "Minimum timeout in milliseconds (recipes without a timeout setting are excluded)",
          },
          {
            name: "maxTimeoutMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3600000 },
            description:
              "Maximum timeout in milliseconds (recipes without a timeout setting are excluded)",
          },
          {
            name: "createdYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Only recipes created in this UTC year",
          },
          {
            name: "excludeCreatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Exclude recipes created in this UTC year",
          },
          {
            name: "updatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Only recipes updated in this UTC year",
          },
          {
            name: "excludeUpdatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
            description: "Exclude recipes updated in this UTC year",
          },
          {
            name: "minNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 160 },
            description: "Minimum name length in code points",
          },
          {
            name: "maxNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 160 },
            description: "Maximum name length in code points",
          },
          {
            name: "minDescriptionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Minimum description length in code points",
          },
          {
            name: "maxDescriptionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Maximum description length in code points",
          },
          {
            name: "lastSource",
            in: "query",
            schema: { type: "string", enum: ["save", "restore"] },
            description:
              "Only recipes whose latest version came from a normal save or a restore",
          },
          {
            name: "excludeLastSource",
            in: "query",
            schema: { type: "string", enum: ["save", "restore"] },
            description:
              "Exclude recipes whose latest version came from this source",
          },
          {
            name: "reusesModule",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
            description:
              "Filter by whether any module is used by more than one node",
          },
          {
            name: "minHistory",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 20 },
            description: "Minimum number of retained history versions",
          },
          {
            name: "maxHistory",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 20 },
            description: "Maximum number of retained history versions",
          },
          {
            name: "lifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "pinned-described",
                "pinned-undescribed",
                "unpinned-described",
                "unpinned-undescribed",
              ],
            },
            description:
              "Only recipes in this favorite/description lifecycle",
          },
          {
            name: "excludeLifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "pinned-described",
                "pinned-undescribed",
                "unpinned-described",
                "unpinned-undescribed",
              ],
            },
            description: "Exclude recipes in this lifecycle",
          },
          {
            name: "createdMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Only recipes created in this UTC month",
          },
          {
            name: "excludeCreatedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Exclude recipes created in this UTC month",
          },
          {
            name: "updatedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Only recipes updated in this UTC month",
          },
          {
            name: "excludeUpdatedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
            description: "Exclude recipes updated in this UTC month",
          },
          {
            name: "minIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 120 },
            description: "Minimum ID length in code points",
          },
          {
            name: "maxIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 120 },
            description: "Maximum ID length in code points",
          },
          {
            name: "minLongestTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 40 },
            description:
              "Minimum longest tag length in code points (0 when untagged)",
          },
          {
            name: "maxLongestTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 40 },
            description:
              "Maximum longest tag length in code points (0 when untagged)",
          },
          {
            name: "minConfigNodes",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Minimum number of nodes with non-empty config",
          },
          {
            name: "maxConfigNodes",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
            description: "Maximum number of nodes with non-empty config",
          },
          {
            name: "minRestoreCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 20 },
            description:
              "Minimum number of restore entries in retained history",
          },
          {
            name: "maxRestoreCount",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 20 },
            description:
              "Maximum number of restore entries in retained history",
          },
          {
            name: "category",
            in: "query",
            schema: { type: "string", enum: ["pinned-set", "pinned-unlimited", "pinned-default", "unpinned-set", "unpinned-unlimited", "unpinned-default"] },
            description: "Only recipes in this favorite/timeout category",
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: { type: "string", enum: ["pinned-set", "pinned-unlimited", "pinned-default", "unpinned-set", "unpinned-unlimited", "unpinned-default"] },
            description: "Exclude recipes in this category",
          },
          {
            name: "createdYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Only recipes created in this UTC year-month (YYYY-MM)",
          },
          {
            name: "excludeCreatedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Exclude recipes created in this UTC year-month",
          },
          {
            name: "updatedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Only recipes updated in this UTC year-month (YYYY-MM)",
          },
          {
            name: "excludeUpdatedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
            description: "Exclude recipes updated in this UTC year-month",
          },
          {
            name: "createdWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Only recipes created on this UTC weekday (0 Sunday to 6 Saturday)",
          },
          {
            name: "excludeCreatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Exclude recipes created on this UTC weekday",
          },
          {
            name: "updatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Only recipes updated on this UTC weekday (0 Sunday to 6 Saturday)",
          },
          {
            name: "excludeUpdatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
            description: "Exclude recipes updated on this UTC weekday",
          },
          {
            name: "minLongestModuleIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 120 },
            description: "Minimum longest module ID length in code points",
          },
          {
            name: "maxLongestModuleIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 120 },
            description: "Maximum longest module ID length in code points",
          },
          {
            name: "minTotalTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400 },
            description: "Minimum total tag length in code points (0 when untagged)",
          },
          {
            name: "maxTotalTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400 },
            description: "Maximum total tag length in code points (0 when untagged)",
          },
          {
            name: "minConfigLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description: "Minimum total node config string length in code points",
          },
          {
            name: "maxConfigLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
            description: "Maximum total node config string length in code points",
          },
          {
            name: "detailCategory",
            in: "query",
            schema: { type: "string", enum: ["pinned-set-described", "pinned-set-undescribed", "pinned-unlimited-described", "pinned-unlimited-undescribed", "pinned-default-described", "pinned-default-undescribed", "unpinned-set-described", "unpinned-set-undescribed", "unpinned-unlimited-described", "unpinned-unlimited-undescribed", "unpinned-default-described", "unpinned-default-undescribed"] },
            description: "Only recipes in this favorite/timeout/description detail category",
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: { type: "string", enum: ["pinned-set-described", "pinned-set-undescribed", "pinned-unlimited-described", "pinned-unlimited-undescribed", "pinned-default-described", "pinned-default-undescribed", "unpinned-set-described", "unpinned-set-undescribed", "unpinned-unlimited-described", "unpinned-unlimited-undescribed", "unpinned-default-described", "unpinned-default-undescribed"] },
            description: "Exclude recipes in this detail category",
          },
          {
            name: "createdDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Only recipes created on this UTC day of month",
          },
          {
            name: "excludeCreatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Exclude recipes created on this UTC day of month",
          },
          {
            name: "updatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Only recipes updated on this UTC day of month",
          },
          {
            name: "excludeUpdatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
            description: "Exclude recipes updated on this UTC day of month",
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 780 },
            description: "Minimum total name/description/ID length in code points",
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 780 },
            description: "Maximum total name/description/ID length in code points",
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Minimum longest name/description/ID length in code points",
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Maximum longest name/description/ID length in code points",
          },
          {
            name: "extendedCategory",
            in: "query",
            schema: { type: "string", enum: ["pinned-set-described-tagged", "pinned-set-described-untagged", "pinned-set-undescribed-tagged", "pinned-set-undescribed-untagged", "pinned-unlimited-described-tagged", "pinned-unlimited-described-untagged", "pinned-unlimited-undescribed-tagged", "pinned-unlimited-undescribed-untagged", "pinned-default-described-tagged", "pinned-default-described-untagged", "pinned-default-undescribed-tagged", "pinned-default-undescribed-untagged", "unpinned-set-described-tagged", "unpinned-set-described-untagged", "unpinned-set-undescribed-tagged", "unpinned-set-undescribed-untagged", "unpinned-unlimited-described-tagged", "unpinned-unlimited-described-untagged", "unpinned-unlimited-undescribed-tagged", "unpinned-unlimited-undescribed-untagged", "unpinned-default-described-tagged", "unpinned-default-described-untagged", "unpinned-default-undescribed-tagged", "unpinned-default-undescribed-untagged"] },
            description: "Only recipes in this favorite/timeout/description/tags extended category",
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: { type: "string", enum: ["pinned-set-described-tagged", "pinned-set-described-untagged", "pinned-set-undescribed-tagged", "pinned-set-undescribed-untagged", "pinned-unlimited-described-tagged", "pinned-unlimited-described-untagged", "pinned-unlimited-undescribed-tagged", "pinned-unlimited-undescribed-untagged", "pinned-default-described-tagged", "pinned-default-described-untagged", "pinned-default-undescribed-tagged", "pinned-default-undescribed-untagged", "unpinned-set-described-tagged", "unpinned-set-described-untagged", "unpinned-set-undescribed-tagged", "unpinned-set-undescribed-untagged", "unpinned-unlimited-described-tagged", "unpinned-unlimited-described-untagged", "unpinned-unlimited-undescribed-tagged", "unpinned-unlimited-undescribed-untagged", "unpinned-default-described-tagged", "unpinned-default-described-untagged", "unpinned-default-undescribed-tagged", "unpinned-default-undescribed-untagged"] },
            description: "Exclude recipes in this extended category",
          },
          {
            name: "createdHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Only recipes created in this UTC hour",
          },
          {
            name: "excludeCreatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Exclude recipes created in this UTC hour",
          },
          {
            name: "updatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Only recipes updated in this UTC hour",
          },
          {
            name: "excludeUpdatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
            description: "Exclude recipes updated in this UTC hour",
          },
          {
            name: "minShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Minimum shortest name/description/ID length in code points; no description counts as 0",
          },
          {
            name: "maxShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 500 },
            description: "Maximum shortest name/description/ID length in code points; no description counts as 0",
          },
        ],
        responses: {
          "200": {
            description:
              "Saved recipes with matched total, overall total (totalAll), pinned count, tag/module counts, and counts (pinned/tags/description/timeout/created and updated years/latest version source/module reuse/lifecycles/created and updated months/categories/created and updated year-months/created and updated weekdays/detail categories/created and updated days/extended categories/created and updated hours, taken before filtering). Years, months, year-months, weekdays, days, and hours are UTC and lengths are code-point counts",
          },
          "400": { description: "Invalid search query" },
        },
      },
      post: {
        tags: ["recipes"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Recipe" },
            },
          },
        },
        responses: {
          "201": { description: "Recipe saved" },
          "422": { description: "Invalid module connections" },
        },
      },
    },
    "/api/recipes/import": {
      post: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RecipeExport" },
            },
          },
        },
        responses: {
          "201": {
            description:
              "Recipe imported (owner/editor only). Version history, tags, and pin are kept; webhook triggers and schedules are never imported. On id collision the recipe is imported under a new '<id>-import' id instead of overwriting; the response reports sourceId and renamed",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["recipe", "sourceId", "renamed"],
                  properties: {
                    recipe: { $ref: "#/components/schemas/Recipe" },
                    sourceId: { type: "string" },
                    renamed: { type: "boolean" },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid recipe export format" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "422": { description: "Invalid module connections" },
        },
      },
    },
    "/api/recipes/validate": {
      post: {
        tags: ["recipes"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Recipe" },
            },
          },
        },
        responses: {
          "200": { description: "Valid recipe" },
          "422": { description: "Invalid recipe" },
        },
      },
    },
    "/api/recipes/{id}": {
      get: {
        tags: ["recipes"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "200": { description: "Recipe" } },
      },
      put: {
        tags: ["recipes"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/Recipe" },
            },
          },
        },
        responses: { "200": { description: "Recipe updated" } },
      },
      delete: {
        tags: ["recipes"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "204": { description: "Recipe deleted" } },
      },
    },
    "/api/recipes/{id}/export": {
      get: {
        tags: ["recipes"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: {
          "200": {
            description:
              "Single recipe JSON download for sharing or migration, including version history, tags, and pin (same recipe shape as in the workspace backup). Webhook triggers and schedules are never included. Readable by anyone who can read the recipe (viewer included)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecipeExport" },
              },
            },
          },
          "400": { description: "Invalid recipe id" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/versions": {
      get: {
        tags: ["recipes"],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "all",
                "version",
                "name",
                "description",
                "tag",
                "module",
                "source",
                "state",
                "restored",
                "config",
              ],
            },
          },
          {
            name: "source",
            in: "query",
            schema: { type: "string", enum: ["save", "restore"] },
          },
          {
            name: "excludeSource",
            in: "query",
            schema: { type: "string", enum: ["save", "restore"] },
          },
          {
            name: "state",
            in: "query",
            schema: { type: "string", enum: ["current", "past"] },
          },
          {
            name: "excludeState",
            in: "query",
            schema: { type: "string", enum: ["current", "past"] },
          },
          { name: "moduleId", in: "query", schema: { type: "string" } },
          {
            name: "excludeModuleId",
            in: "query",
            schema: { type: "string" },
          },
          { name: "tag", in: "query", schema: { type: "string" } },
          { name: "excludeTag", in: "query", schema: { type: "string" } },
          {
            name: "hasDescription",
            in: "query",
            schema: { type: "boolean" },
          },
          { name: "hasTags", in: "query", schema: { type: "boolean" } },
          {
            name: "timeout",
            in: "query",
            schema: {
              type: "string",
              enum: ["default", "unlimited", "limited"],
            },
          },
          {
            name: "excludeTimeout",
            in: "query",
            schema: {
              type: "string",
              enum: ["default", "unlimited", "limited"],
            },
          },
          {
            name: "savedYear",
            in: "query",
            schema: { type: "integer", minimum: 1970, maximum: 9999 },
          },
          {
            name: "excludeSavedYear",
            in: "query",
            schema: { type: "integer", minimum: 1970, maximum: 9999 },
          },
          {
            name: "lifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save",
                "current-restore",
                "past-save",
                "past-restore",
              ],
            },
          },
          {
            name: "excludeLifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save",
                "current-restore",
                "past-save",
                "past-restore",
              ],
            },
          },
          {
            name: "savedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
          },
          {
            name: "excludeSavedMonth",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 12 },
          },
          {
            name: "minRestoredFrom",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000000 },
          },
          {
            name: "maxRestoredFrom",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000000 },
          },
          {
            name: "minConfigNodes",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
          },
          {
            name: "maxConfigNodes",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
          },
          {
            name: "minTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 40 },
          },
          {
            name: "maxTagLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 40 },
          },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-default",
                "current-unlimited",
                "current-limited",
                "past-default",
                "past-unlimited",
                "past-limited",
              ],
            },
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-default",
                "current-unlimited",
                "current-limited",
                "past-default",
                "past-unlimited",
                "past-limited",
              ],
            },
          },
          {
            name: "savedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeSavedYearMonth",
            in: "query",
            schema: { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" },
          },
          {
            name: "minModuleIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 200 },
          },
          {
            name: "maxModuleIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 200 },
          },
          {
            name: "minConfigLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxConfigLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save-default",
                "current-save-unlimited",
                "current-save-limited",
                "current-restore-default",
                "current-restore-unlimited",
                "current-restore-limited",
                "past-save-default",
                "past-save-unlimited",
                "past-save-limited",
                "past-restore-default",
                "past-restore-unlimited",
                "past-restore-limited",
              ],
            },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save-default",
                "current-save-unlimited",
                "current-save-limited",
                "current-restore-default",
                "current-restore-unlimited",
                "current-restore-limited",
                "past-save-default",
                "past-save-unlimited",
                "past-save-limited",
                "past-restore-default",
                "past-restore-unlimited",
                "past-restore-limited",
              ],
            },
          },
          {
            name: "savedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeSavedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "savedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeSavedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 200000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 200000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "extendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save-default-described",
                "current-save-default-plain",
                "current-save-unlimited-described",
                "current-save-unlimited-plain",
                "current-save-limited-described",
                "current-save-limited-plain",
                "current-restore-default-described",
                "current-restore-default-plain",
                "current-restore-unlimited-described",
                "current-restore-unlimited-plain",
                "current-restore-limited-described",
                "current-restore-limited-plain",
                "past-save-default-described",
                "past-save-default-plain",
                "past-save-unlimited-described",
                "past-save-unlimited-plain",
                "past-save-limited-described",
                "past-save-limited-plain",
                "past-restore-default-described",
                "past-restore-default-plain",
                "past-restore-unlimited-described",
                "past-restore-unlimited-plain",
                "past-restore-limited-described",
                "past-restore-limited-plain",
              ],
            },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "current-save-default-described",
                "current-save-default-plain",
                "current-save-unlimited-described",
                "current-save-unlimited-plain",
                "current-save-limited-described",
                "current-save-limited-plain",
                "current-restore-default-described",
                "current-restore-default-plain",
                "current-restore-unlimited-described",
                "current-restore-unlimited-plain",
                "current-restore-limited-described",
                "current-restore-limited-plain",
                "past-save-default-described",
                "past-save-default-plain",
                "past-save-unlimited-described",
                "past-save-unlimited-plain",
                "past-save-limited-described",
                "past-save-limited-plain",
                "past-restore-default-described",
                "past-restore-default-plain",
                "past-restore-unlimited-described",
                "past-restore-unlimited-plain",
                "past-restore-limited-described",
                "past-restore-limited-plain",
              ],
            },
          },
          {
            name: "savedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeSavedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "minShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minTags",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10 },
          },
          {
            name: "maxTags",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10 },
          },
          {
            name: "minModules",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
          },
          {
            name: "maxModules",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
          },
          {
            name: "minTimeoutMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3600000 },
          },
          {
            name: "maxTimeoutMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3600000 },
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
            name: "minDescriptionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "maxDescriptionLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 10000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "relevance",
                "version-desc",
                "version-asc",
                "saved-desc",
                "saved-asc",
                "name-asc",
                "name-desc",
                "steps-asc",
                "steps-desc",
                "current",
                "tags-asc",
                "tags-desc",
                "timeout-asc",
                "timeout-desc",
                "modules-asc",
                "modules-desc",
                "name-length-asc",
                "name-length-desc",
                "description-length-asc",
                "description-length-desc",
                "restored-first",
                "past-first",
                "lifecycle",
                "lifecycle-desc",
                "saved-month-asc",
                "saved-month-desc",
                "restored-from-asc",
                "restored-from-desc",
                "config-nodes-asc",
                "config-nodes-desc",
                "tag-length-asc",
                "tag-length-desc",
                "category",
                "category-desc",
                "saved-year-month-asc",
                "saved-year-month-desc",
                "module-id-length-asc",
                "module-id-length-desc",
                "config-length-asc",
                "config-length-desc",
                "detail-category",
                "detail-category-desc",
                "saved-weekday-asc",
                "saved-weekday-desc",
                "saved-day-asc",
                "saved-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "extended-category",
                "extended-category-desc",
                "saved-hour-asc",
                "saved-hour-desc",
                "shortest-length-asc",
                "shortest-length-desc",
              ],
            },
          },
          {
            name: "savedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "savedTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "minVersion",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000000 },
          },
          {
            name: "maxVersion",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 1000000 },
          },
          {
            name: "minSteps",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
          },
          {
            name: "maxSteps",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 24 },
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
              "Recipe version history (latest 20 versions retained) optionally filtered by keyword (multiple terms, quoted phrases, and -term exclusion; target selectable among version, name, description, tags, modules used, kind, current/past, restored-from version, and node settings, with recipe id included when searching everywhere), kind and excluded kind, current/past and excluded state, module used and excluded module, tag and excluded tag, description and tag presence, timeout setting and excluded timeout setting, saved year and excluded saved year, combined current/past and kind state and its exclusion, saved month and excluded saved month, state category (current/past by timeout setting) and its exclusion, saved year-month and its exclusion, detailed state category (current/past by kind by timeout setting) and its exclusion, saved weekday (UTC, 0=Sunday) and its exclusion, saved day (UTC) and its exclusion, total length (name, description, tags, module ids, and config strings) and longest-field length ranges, extended category (detailed state category by description presence) and its exclusion, saved hour (UTC) and its exclusion, and shortest-field length range, restored-from, configured-node-count, longest-tag-length, longest-module-id-length, and config-length ranges, tag-count, module-kind-count, timeout-value, name-length, and description-length ranges, saved period, and version and step ranges and sorted (default is newest version first; relevance, tag-count, timeout, module-count, name-length, description-length, restored-first, past-first, combined-state, saved-month, restored-from, configured-node-count, longest-tag-length, state-category, saved-year-month, longest-module-id-length, config-length, detailed-state-category, saved-weekday, saved-day, total-length, longest-field-length, extended-category, saved-hour, and shortest-field-length sorts available), with total, totalAll, and per-kind, per-state, per-module, per-tag, description-presence, tag-presence, timeout, saved-year, combined-state, saved-month, state-category, saved-year-month, detailed-state-category, saved-weekday, saved-day, extended-category, and saved-hour counts computed before filtering. Saved year, month, year-month, weekday, day, and hour are UTC, lengths are code-point counts (longest module id is 0 without nodes, config length totals node config strings), restored-from ranges and sorts exclude versions without one (placed last when sorting), and timeout-value ranges exclude versions without a timeout value.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/RecipeVersionHistory" },
              },
            },
          },
          "400": { description: "Invalid version history filter" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/versions/{version}/restore": {
      post: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          {
            name: "version",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          "200": {
            description:
              "Restored as a new version (owner/editor only); history is kept",
          },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/duplicate": {
      post: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                properties: {
                  name: { type: "string", minLength: 1, maxLength: 160 },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description:
              "Duplicated as a new recipe (owner/editor only): new id, version 1, tags kept; version history, webhook triggers, and schedules are not copied. Name defaults to '<name> のコピー' made unique",
          },
          "400": { description: "Invalid recipe id or duplicate name" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/pin": {
      put: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                additionalProperties: false,
                required: ["pinned"],
                properties: { pinned: { type: "boolean" } },
              },
            },
          },
        },
        responses: {
          "200": {
            description:
              "Favorite (pin) updated (owner/editor only, workspace-shared); version and updatedAt are unchanged",
          },
          "400": { description: "Invalid recipe id or pinned value" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/run": {
      post: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RunRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Execution result with runId and applied timeoutMs (0 = unlimited)" },
          "429": { description: "Concurrency limit reached (RUN_CONCURRENCY_LIMITED with limit and queueMax); recorded as a failed run" },
          "504": { description: "Run timed out (RUN_TIMEOUT with timeoutMs); recorded as a failed run" },
        },
      },
    },
    "/api/recipes/{id}/triggers": {
      get: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "name", "prefix", "id", "status", "usage"],
            },
          },
          {
            name: "status",
            in: "query",
            schema: { type: "string", enum: ["active", "revoked"] },
          },
          {
            name: "excludeStatus",
            in: "query",
            schema: { type: "string", enum: ["active", "revoked"] },
          },
          {
            name: "usage",
            in: "query",
            schema: { type: "string", enum: ["used", "unused"] },
          },
          {
            name: "excludeUsage",
            in: "query",
            schema: { type: "string", enum: ["used", "unused"] },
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
            name: "minLifetimeDays",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 36500 },
          },
          {
            name: "maxLifetimeDays",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 36500 },
          },
          {
            name: "createdMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
          },
          {
            name: "excludeCreatedMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
          },
          {
            name: "lastUsedMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
          },
          {
            name: "excludeLastUsedMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
          },
          {
            name: "revokedMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
          },
          {
            name: "excludeRevokedMonth",
            in: "query",
            schema: {
              type: "string",
              pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$",
            },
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
              enum: [
                "active-used-shared",
                "active-used-solo",
                "active-unused-shared",
                "active-unused-solo",
                "revoked-used-shared",
                "revoked-used-solo",
                "revoked-unused-shared",
                "revoked-unused-solo",
              ],
            },
          },
          {
            name: "excludeStateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-used-shared",
                "active-used-solo",
                "active-unused-shared",
                "active-unused-solo",
                "revoked-used-shared",
                "revoked-used-solo",
                "revoked-unused-shared",
                "revoked-unused-solo",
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
            name: "lastUsedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeLastUsedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "revokedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeRevokedWeekday",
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
            name: "lastUsedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeLastUsedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "revokedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeRevokedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 3000 },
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
            name: "minRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "maxRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-used-name-shared-prefix-shared",
                "active-used-name-shared-prefix-solo",
                "active-used-name-solo-prefix-shared",
                "active-used-name-solo-prefix-solo",
                "active-unused-name-shared-prefix-shared",
                "active-unused-name-shared-prefix-solo",
                "active-unused-name-solo-prefix-shared",
                "active-unused-name-solo-prefix-solo",
                "revoked-used-name-shared-prefix-shared",
                "revoked-used-name-shared-prefix-solo",
                "revoked-used-name-solo-prefix-shared",
                "revoked-used-name-solo-prefix-solo",
                "revoked-unused-name-shared-prefix-shared",
                "revoked-unused-name-shared-prefix-solo",
                "revoked-unused-name-solo-prefix-shared",
                "revoked-unused-name-solo-prefix-solo",
              ],
            },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-used-name-shared-prefix-shared",
                "active-used-name-shared-prefix-solo",
                "active-used-name-solo-prefix-shared",
                "active-used-name-solo-prefix-solo",
                "active-unused-name-shared-prefix-shared",
                "active-unused-name-shared-prefix-solo",
                "active-unused-name-solo-prefix-shared",
                "active-unused-name-solo-prefix-solo",
                "revoked-used-name-shared-prefix-shared",
                "revoked-used-name-shared-prefix-solo",
                "revoked-used-name-solo-prefix-shared",
                "revoked-used-name-solo-prefix-solo",
                "revoked-unused-name-shared-prefix-shared",
                "revoked-unused-name-shared-prefix-solo",
                "revoked-unused-name-solo-prefix-shared",
                "revoked-unused-name-solo-prefix-solo",
              ],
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
            name: "lastUsedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeLastUsedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "revokedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeRevokedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "minCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 4000 },
          },
          {
            name: "maxCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 4000 },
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
              enum: [
                "active-used-name-shared-prefix-shared-spaced",
                "active-used-name-shared-prefix-shared-compact",
                "active-used-name-shared-prefix-solo-spaced",
                "active-used-name-shared-prefix-solo-compact",
                "active-used-name-solo-prefix-shared-spaced",
                "active-used-name-solo-prefix-shared-compact",
                "active-used-name-solo-prefix-solo-spaced",
                "active-used-name-solo-prefix-solo-compact",
                "active-unused-name-shared-prefix-shared-spaced",
                "active-unused-name-shared-prefix-shared-compact",
                "active-unused-name-shared-prefix-solo-spaced",
                "active-unused-name-shared-prefix-solo-compact",
                "active-unused-name-solo-prefix-shared-spaced",
                "active-unused-name-solo-prefix-shared-compact",
                "active-unused-name-solo-prefix-solo-spaced",
                "active-unused-name-solo-prefix-solo-compact",
                "revoked-used-name-shared-prefix-shared-spaced",
                "revoked-used-name-shared-prefix-shared-compact",
                "revoked-used-name-shared-prefix-solo-spaced",
                "revoked-used-name-shared-prefix-solo-compact",
                "revoked-used-name-solo-prefix-shared-spaced",
                "revoked-used-name-solo-prefix-shared-compact",
                "revoked-used-name-solo-prefix-solo-spaced",
                "revoked-used-name-solo-prefix-solo-compact",
                "revoked-unused-name-shared-prefix-shared-spaced",
                "revoked-unused-name-shared-prefix-shared-compact",
                "revoked-unused-name-shared-prefix-solo-spaced",
                "revoked-unused-name-shared-prefix-solo-compact",
                "revoked-unused-name-solo-prefix-shared-spaced",
                "revoked-unused-name-solo-prefix-shared-compact",
                "revoked-unused-name-solo-prefix-solo-spaced",
                "revoked-unused-name-solo-prefix-solo-compact",
              ],
            },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-used-name-shared-prefix-shared-spaced",
                "active-used-name-shared-prefix-shared-compact",
                "active-used-name-shared-prefix-solo-spaced",
                "active-used-name-shared-prefix-solo-compact",
                "active-used-name-solo-prefix-shared-spaced",
                "active-used-name-solo-prefix-shared-compact",
                "active-used-name-solo-prefix-solo-spaced",
                "active-used-name-solo-prefix-solo-compact",
                "active-unused-name-shared-prefix-shared-spaced",
                "active-unused-name-shared-prefix-shared-compact",
                "active-unused-name-shared-prefix-solo-spaced",
                "active-unused-name-shared-prefix-solo-compact",
                "active-unused-name-solo-prefix-shared-spaced",
                "active-unused-name-solo-prefix-shared-compact",
                "active-unused-name-solo-prefix-solo-spaced",
                "active-unused-name-solo-prefix-solo-compact",
                "revoked-used-name-shared-prefix-shared-spaced",
                "revoked-used-name-shared-prefix-shared-compact",
                "revoked-used-name-shared-prefix-solo-spaced",
                "revoked-used-name-shared-prefix-solo-compact",
                "revoked-used-name-solo-prefix-shared-spaced",
                "revoked-used-name-solo-prefix-shared-compact",
                "revoked-used-name-solo-prefix-solo-spaced",
                "revoked-used-name-solo-prefix-solo-compact",
                "revoked-unused-name-shared-prefix-shared-spaced",
                "revoked-unused-name-shared-prefix-shared-compact",
                "revoked-unused-name-shared-prefix-solo-spaced",
                "revoked-unused-name-shared-prefix-solo-compact",
                "revoked-unused-name-solo-prefix-shared-spaced",
                "revoked-unused-name-solo-prefix-shared-compact",
                "revoked-unused-name-solo-prefix-solo-spaced",
                "revoked-unused-name-solo-prefix-solo-compact",
              ],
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
            name: "lastUsedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeLastUsedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "revokedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeRevokedMinute",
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
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "registered",
                "name-asc",
                "name-desc",
                "created-desc",
                "created-asc",
                "last-used-desc",
                "last-used-asc",
                "status",
                "relevance",
                "prefix-asc",
                "prefix-desc",
                "revoked-first",
                "used-first",
                "unused-first",
                "name-length-asc",
                "name-length-desc",
                "id-asc",
                "id-desc",
                "lifecycle",
                "revoked-desc",
                "revoked-asc",
                "lifecycle-desc",
                "prefix-length-asc",
                "prefix-length-desc",
                "lifetime-asc",
                "lifetime-desc",
                "created-month-asc",
                "created-month-desc",
                "last-used-month-asc",
                "last-used-month-desc",
                "revoked-month-asc",
                "revoked-month-desc",
                "id-length-asc",
                "id-length-desc",
                "state-category",
                "state-category-desc",
                "created-weekday-asc",
                "created-weekday-desc",
                "last-used-weekday-asc",
                "last-used-weekday-desc",
                "revoked-weekday-asc",
                "revoked-weekday-desc",
                "created-day-asc",
                "created-day-desc",
                "last-used-day-asc",
                "last-used-day-desc",
                "revoked-day-asc",
                "revoked-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "recipe-id-length-asc",
                "recipe-id-length-desc",
                "detail-category",
                "detail-category-desc",
                "created-hour-asc",
                "created-hour-desc",
                "last-used-hour-asc",
                "last-used-hour-desc",
                "revoked-hour-asc",
                "revoked-hour-desc",
                "combined-length-asc",
                "combined-length-desc",
                "shortest-length-asc",
                "shortest-length-desc",
                "extended-category",
                "extended-category-desc",
                "created-minute-asc",
                "created-minute-desc",
                "last-used-minute-asc",
                "last-used-minute-desc",
                "revoked-minute-asc",
                "revoked-minute-desc",
                "length-spread-asc",
                "length-spread-desc",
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
              "Webhook trigger metadata (owner only; token secrets are never included) optionally filtered by keyword (whitespace-separated terms, quoted phrases, and -term exclusions over id, recipe id, name, public prefix, status, and usage, narrowed by match), status, excluded status, usage, excluded usage, combined lifecycle state (status and usage) and its exclusion, issued year (UTC) and its exclusion, name length range (code points), last-used year (UTC) and its exclusion, revoked year (UTC) and its exclusion, public prefix length range (code points), lifetime range in days from issuance to revocation, issued month (UTC, YYYY-MM) and its exclusion, last-used month (UTC) and its exclusion, revoked month (UTC) and its exclusion, ID length range (code points), state category (status, usage, and whether another trigger in the same recipe shares the name) and its exclusion, issued weekday (UTC, 0=Sunday) and its exclusion, last-used weekday (UTC) and its exclusion, revoked weekday (UTC) and its exclusion, issued day (UTC) and its exclusion, last-used day (UTC) and its exclusion, revoked day (UTC) and its exclusion, total length range (name, public prefix, and ID), longest item length range (name, public prefix, and ID), recipe ID length range (code points), detail category (status, usage, whether another trigger in the same recipe shares the name, and whether another shares the public prefix) and its exclusion, issued hour (UTC) and its exclusion, last-used hour (UTC) and its exclusion, revoked hour (UTC) and its exclusion, combined length range (name, public prefix, ID, and recipe ID), shortest item length range (name, public prefix, ID, and recipe ID), extended category (detail category and whether the name contains whitespace) and its exclusion, issued minute (UTC) and its exclusion, last-used minute (UTC) and its exclusion, revoked minute (UTC) and its exclusion, length spread range (longest minus shortest of name, public prefix, ID, and recipe ID), issued period, last-used period, and revoked period and sorted (default is issued order; unused triggers last for last-used, last-used-month, last-used-weekday, last-used-day, last-used-hour, and last-used-minute sorts and unrevoked triggers last for revoked, lifetime, revoked-month, revoked-weekday, revoked-day, revoked-hour, and revoked-minute sorts), with total, totalAll, and per-status, per-usage, per-lifecycle, per-issued-year, per-last-used-year, per-revoked-year, per-issued-month, per-last-used-month, per-revoked-month, per-state-category, per-issued-weekday, per-last-used-weekday, per-revoked-weekday, per-issued-day, per-last-used-day, per-revoked-day, per-detail-category, per-issued-hour, per-last-used-hour, per-revoked-hour, per-extended-category, per-issued-minute, per-last-used-minute, and per-revoked-minute counts computed before filtering.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: [
                    "triggers",
                    "total",
                    "totalAll",
                    "statuses",
                    "usages",
                    "lifecycles",
                    "years",
                    "lastUsedYears",
                    "revokedYears",
                    "createdMonths",
                    "lastUsedMonths",
                    "revokedMonths",
                    "stateCategories",
                    "createdWeekdays",
                    "lastUsedWeekdays",
                    "revokedWeekdays",
                    "createdDays",
                    "lastUsedDays",
                    "revokedDays",
                    "detailCategories",
                    "createdHours",
                    "lastUsedHours",
                    "revokedHours",
                    "extendedCategories",
                    "createdMinutes",
                    "lastUsedMinutes",
                    "revokedMinutes",
                  ],
                  properties: {
                    triggers: { type: "array", items: { type: "object" } },
                    total: { type: "integer", minimum: 0 },
                    totalAll: { type: "integer", minimum: 0 },
                    statuses: {
                      type: "array",
                      items: { type: "object" },
                    },
                    usages: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lifecycles: {
                      type: "array",
                      items: { type: "object" },
                    },
                    years: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedYears: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedYears: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    stateCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    detailCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    extendedCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastUsedMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    revokedMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid webhook list filter" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      post: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/TriggerCreate" },
            },
          },
        },
        responses: {
          "201": {
            description:
              "Webhook trigger issued; raw token and run path shown once",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/TriggerCreated" },
              },
            },
          },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/triggers/{triggerId}": {
      delete: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          { name: "triggerId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Webhook trigger revoked" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/recipes/{id}/schedules": {
      get: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: ["all", "id", "name", "message", "status", "error", "state"],
            },
          },
          {
            name: "enabled",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "lastStatus",
            in: "query",
            schema: {
              type: "string",
              enum: ["success", "failed", "skipped", "none"],
            },
          },
          {
            name: "excludeLastStatus",
            in: "query",
            schema: {
              type: "string",
              enum: ["success", "failed", "skipped", "none"],
            },
          },
          {
            name: "hasError",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "dueState",
            in: "query",
            schema: { type: "string", enum: ["overdue", "upcoming"] },
          },
          {
            name: "excludeDueState",
            in: "query",
            schema: { type: "string", enum: ["overdue", "upcoming"] },
          },
          {
            name: "intervalBand",
            in: "query",
            schema: { type: "string", enum: ["hourly", "daily", "weekly"] },
          },
          {
            name: "excludeIntervalBand",
            in: "query",
            schema: { type: "string", enum: ["hourly", "daily", "weekly"] },
          },
          {
            name: "hasLastRun",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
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
            name: "minMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "maxMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "lifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: ["enabled-overdue", "enabled-upcoming", "disabled"],
            },
          },
          {
            name: "excludeLifecycle",
            in: "query",
            schema: {
              type: "string",
              enum: ["enabled-overdue", "enabled-upcoming", "disabled"],
            },
          },
          {
            name: "updatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "excludeUpdatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "lastRunYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "excludeLastRunYear",
            in: "query",
            schema: { type: "integer", minimum: 1900, maximum: 9999 },
          },
          {
            name: "edited",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "minErrorLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "maxErrorLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error",
                "enabled-error",
                "disabled-no-error",
                "disabled-error",
              ],
            },
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error",
                "enabled-error",
                "disabled-no-error",
                "disabled-error",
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
            name: "updatedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeUpdatedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "lastRunMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeLastRunMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "nextMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeNextMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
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
              enum: [
                "enabled-no-error-run",
                "enabled-no-error-no-run",
                "enabled-error-run",
                "enabled-error-no-run",
                "disabled-no-error-run",
                "disabled-no-error-no-run",
                "disabled-error-run",
                "disabled-error-no-run",
              ],
            },
          },
          {
            name: "excludeStateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error-run",
                "enabled-no-error-no-run",
                "enabled-error-run",
                "enabled-error-no-run",
                "disabled-no-error-run",
                "disabled-no-error-no-run",
                "disabled-error-run",
                "disabled-error-no-run",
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
            name: "updatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeUpdatedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "lastRunWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeLastRunWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "nextWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeNextWeekday",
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
            name: "updatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeUpdatedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "lastRunDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeLastRunDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "nextDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeNextDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 26000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 26000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "minRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "maxRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 1000 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error-run-edited",
                "enabled-no-error-run-unedited",
                "enabled-no-error-no-run-edited",
                "enabled-no-error-no-run-unedited",
                "enabled-error-run-edited",
                "enabled-error-run-unedited",
                "enabled-error-no-run-edited",
                "enabled-error-no-run-unedited",
                "disabled-no-error-run-edited",
                "disabled-no-error-run-unedited",
                "disabled-no-error-no-run-edited",
                "disabled-no-error-no-run-unedited",
                "disabled-error-run-edited",
                "disabled-error-run-unedited",
                "disabled-error-no-run-edited",
                "disabled-error-no-run-unedited",
              ],
            },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error-run-edited",
                "enabled-no-error-run-unedited",
                "enabled-no-error-no-run-edited",
                "enabled-no-error-no-run-unedited",
                "enabled-error-run-edited",
                "enabled-error-run-unedited",
                "enabled-error-no-run-edited",
                "enabled-error-no-run-unedited",
                "disabled-no-error-run-edited",
                "disabled-no-error-run-unedited",
                "disabled-no-error-no-run-edited",
                "disabled-no-error-no-run-unedited",
                "disabled-error-run-edited",
                "disabled-error-run-unedited",
                "disabled-error-no-run-edited",
                "disabled-error-no-run-unedited",
              ],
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
            name: "updatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeUpdatedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "lastRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeLastRunHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "nextHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeNextHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "minCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 27000 },
          },
          {
            name: "maxCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 27000 },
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
              enum: [
                "enabled-no-error-run-edited-spaced",
                "enabled-no-error-run-edited-compact",
                "enabled-no-error-run-unedited-spaced",
                "enabled-no-error-run-unedited-compact",
                "enabled-no-error-no-run-edited-spaced",
                "enabled-no-error-no-run-edited-compact",
                "enabled-no-error-no-run-unedited-spaced",
                "enabled-no-error-no-run-unedited-compact",
                "enabled-error-run-edited-spaced",
                "enabled-error-run-edited-compact",
                "enabled-error-run-unedited-spaced",
                "enabled-error-run-unedited-compact",
                "enabled-error-no-run-edited-spaced",
                "enabled-error-no-run-edited-compact",
                "enabled-error-no-run-unedited-spaced",
                "enabled-error-no-run-unedited-compact",
                "disabled-no-error-run-edited-spaced",
                "disabled-no-error-run-edited-compact",
                "disabled-no-error-run-unedited-spaced",
                "disabled-no-error-run-unedited-compact",
                "disabled-no-error-no-run-edited-spaced",
                "disabled-no-error-no-run-edited-compact",
                "disabled-no-error-no-run-unedited-spaced",
                "disabled-no-error-no-run-unedited-compact",
                "disabled-error-run-edited-spaced",
                "disabled-error-run-edited-compact",
                "disabled-error-run-unedited-spaced",
                "disabled-error-run-unedited-compact",
                "disabled-error-no-run-edited-spaced",
                "disabled-error-no-run-edited-compact",
                "disabled-error-no-run-unedited-spaced",
                "disabled-error-no-run-unedited-compact",
              ],
            },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "enabled-no-error-run-edited-spaced",
                "enabled-no-error-run-edited-compact",
                "enabled-no-error-run-unedited-spaced",
                "enabled-no-error-run-unedited-compact",
                "enabled-no-error-no-run-edited-spaced",
                "enabled-no-error-no-run-edited-compact",
                "enabled-no-error-no-run-unedited-spaced",
                "enabled-no-error-no-run-unedited-compact",
                "enabled-error-run-edited-spaced",
                "enabled-error-run-edited-compact",
                "enabled-error-run-unedited-spaced",
                "enabled-error-run-unedited-compact",
                "enabled-error-no-run-edited-spaced",
                "enabled-error-no-run-edited-compact",
                "enabled-error-no-run-unedited-spaced",
                "enabled-error-no-run-unedited-compact",
                "disabled-no-error-run-edited-spaced",
                "disabled-no-error-run-edited-compact",
                "disabled-no-error-run-unedited-spaced",
                "disabled-no-error-run-unedited-compact",
                "disabled-no-error-no-run-edited-spaced",
                "disabled-no-error-no-run-edited-compact",
                "disabled-no-error-no-run-unedited-spaced",
                "disabled-no-error-no-run-unedited-compact",
                "disabled-error-run-edited-spaced",
                "disabled-error-run-edited-compact",
                "disabled-error-run-unedited-spaced",
                "disabled-error-run-unedited-compact",
                "disabled-error-no-run-edited-spaced",
                "disabled-error-no-run-edited-compact",
                "disabled-error-no-run-unedited-spaced",
                "disabled-error-no-run-unedited-compact",
              ],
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
            name: "updatedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeUpdatedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "lastRunMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeLastRunMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "nextMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeNextMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "minLengthSpread",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "maxLengthSpread",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 12000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "registered",
                "name-asc",
                "name-desc",
                "interval-asc",
                "interval-desc",
                "next-asc",
                "next-desc",
                "last-run-desc",
                "last-run-asc",
                "created-desc",
                "created-asc",
                "enabled",
                "relevance",
                "updated-desc",
                "updated-asc",
                "message-asc",
                "message-desc",
                "disabled",
                "overdue-first",
                "name-length-asc",
                "name-length-desc",
                "message-length-asc",
                "message-length-desc",
                "lifecycle",
                "lifecycle-desc",
                "id-asc",
                "id-desc",
                "error-length-asc",
                "error-length-desc",
                "edited-first",
                "unedited-first",
                "category",
                "category-desc",
                "created-month-asc",
                "created-month-desc",
                "updated-month-asc",
                "updated-month-desc",
                "last-run-month-asc",
                "last-run-month-desc",
                "next-month-asc",
                "next-month-desc",
                "id-length-asc",
                "id-length-desc",
                "state-category",
                "state-category-desc",
                "created-weekday-asc",
                "created-weekday-desc",
                "updated-weekday-asc",
                "updated-weekday-desc",
                "last-run-weekday-asc",
                "last-run-weekday-desc",
                "next-weekday-asc",
                "next-weekday-desc",
                "created-day-asc",
                "created-day-desc",
                "updated-day-asc",
                "updated-day-desc",
                "last-run-day-asc",
                "last-run-day-desc",
                "next-day-asc",
                "next-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "recipe-id-length-asc",
                "recipe-id-length-desc",
                "detail-category",
                "detail-category-desc",
                "created-hour-asc",
                "created-hour-desc",
                "updated-hour-asc",
                "updated-hour-desc",
                "last-run-hour-asc",
                "last-run-hour-desc",
                "next-hour-asc",
                "next-hour-desc",
                "combined-length-asc",
                "combined-length-desc",
                "shortest-length-asc",
                "shortest-length-desc",
                "extended-category",
                "extended-category-desc",
                "created-minute-asc",
                "created-minute-desc",
                "updated-minute-asc",
                "updated-minute-desc",
                "last-run-minute-asc",
                "last-run-minute-desc",
                "next-minute-asc",
                "next-minute-desc",
                "length-spread-asc",
                "length-spread-desc",
              ],
            },
          },
          {
            name: "minIntervalMinutes",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 10080 },
          },
          {
            name: "maxIntervalMinutes",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 10080 },
          },
          {
            name: "nextFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "nextTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "lastRunFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "lastRunTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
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
            name: "updatedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "updatedTo",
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
              "Recipe schedules (owner only) optionally filtered by keyword (whitespace-separated terms, quoted phrases, and -term exclusions over id, recipe id, name, message, last status, last error, and enabled state, optionally narrowed by match target), enabled state, last status (none means never run), excluded last status, error presence, due state (overdue or upcoming, enabled schedules only), excluded due state, interval band (hourly up to 60 minutes, daily up to 1440, weekly beyond) and its exclusion, last-run presence, registered year (UTC) and its exclusion, name and message length ranges, combined enabled/due state (enabled-overdue, enabled-upcoming, or disabled) and its exclusion, updated and last-run years (UTC) and their exclusions (never-run schedules are excluded from last-run year but kept by its exclusion), change-record presence (updated time differs from registered time), error length range (no error counts as 0), state category (enabled or disabled by error presence, enabled-no-error first) and its exclusion, registered, updated, last-run, and next-run months (UTC YYYY-MM) and their exclusions (never-run schedules are excluded from last-run month but kept by its exclusion and placed last for last-run month sorts), detailed state category (enabled or disabled by error presence by last-run presence, enabled-no-error-run first) and its exclusion, registered, updated, last-run, and next-run weekdays (UTC, 0=Sunday) and days (UTC 1-31) and their exclusions (never-run schedules are excluded from last-run weekday/day but kept by their exclusions and placed last for last-run weekday/day sorts), total and longest item (name, message, error, and id; no error counts as 0) and recipe ID length ranges, detail category (enabled or disabled by error presence by last-run presence by change-record presence, enabled-no-error-run-edited first) and its exclusion, registered, updated, last-run, and next-run hours (UTC 0-23) and their exclusions (never-run schedules are excluded from last-run hour but kept by its exclusion and placed last for last-run hour sorts), combined (name, message, error, id, and recipe id) and shortest-field (name, message, id, and recipe id) length ranges, extended category (detail category by message spacing, enabled-no-error-run-edited-spaced first) and its exclusion, registered, updated, last-run, and next-run minutes (UTC 0-59) and their exclusions (never-run schedules are excluded from last-run minute but kept by its exclusion and placed last for last-run minute sorts), length-spread (longest minus shortest of name, message, id, and recipe id) range, ID length range, interval range, next-run period, last-run period, created period, and updated period and sorted (default is registered order; never-run schedules last for last-run sorts; relevance weighs name, id, message, status, error, and state), with total, totalAll, and per-enabled-state, per-last-status, error-presence, due-state, interval-band, last-run-presence, registered-year, combined-state, updated-year, last-run-year, change-record-presence, state-category, registered-month, updated-month, last-run-month, next-run-month, detailed-state-category, registered-weekday, updated-weekday, last-run-weekday, next-run-weekday, registered-day, updated-day, last-run-day, next-run-day, detail-category, registered-hour, updated-hour, last-run-hour, next-run-hour, extended-category, registered-minute, updated-minute, last-run-minute, and next-run-minute counts computed before filtering.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: [
                    "schedules",
                    "total",
                    "totalAll",
                    "enabledStates",
                    "lastStatuses",
                    "errorPresence",
                    "dueStates",
                    "intervalBands",
                    "runPresence",
                    "years",
                    "lifecycles",
                    "updatedYears",
                    "lastRunYears",
                    "editedPresence",
                    "categories",
                    "createdMonths",
                    "updatedMonths",
                    "lastRunMonths",
                    "nextMonths",
                    "stateCategories",
                    "createdWeekdays",
                    "updatedWeekdays",
                    "lastRunWeekdays",
                    "nextWeekdays",
                    "createdDays",
                    "updatedDays",
                    "lastRunDays",
                    "nextDays",
                    "detailCategories",
                    "createdHours",
                    "updatedHours",
                    "lastRunHours",
                    "nextHours",
                    "extendedCategories",
                    "createdMinutes",
                    "updatedMinutes",
                    "lastRunMinutes",
                    "nextMinutes",
                  ],
                  properties: {
                    schedules: { type: "array", items: { type: "object" } },
                    total: { type: "integer", minimum: 0 },
                    totalAll: { type: "integer", minimum: 0 },
                    enabledStates: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastStatuses: {
                      type: "array",
                      items: { type: "object" },
                    },
                    errorPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    dueStates: {
                      type: "array",
                      items: { type: "object" },
                    },
                    intervalBands: {
                      type: "array",
                      items: { type: "object" },
                    },
                    runPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    years: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lifecycles: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedYears: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunYears: {
                      type: "array",
                      items: { type: "object" },
                    },
                    editedPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    categories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    nextMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    stateCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    nextWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    nextDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    detailCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    nextHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    extendedCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    updatedMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lastRunMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    nextMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid schedule list filter" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      post: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ScheduleCreate" },
            },
          },
        },
        responses: {
          "201": { description: "Schedule registered" },
          "400": { description: "Invalid schedule" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
          "409": { description: "Schedule limit reached for this recipe" },
        },
      },
    },
    "/api/recipes/{id}/schedules/{scheduleId}": {
      patch: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          {
            name: "scheduleId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ScheduleUpdate" },
            },
          },
        },
        responses: {
          "200": { description: "Schedule updated" },
          "400": { description: "Invalid schedule patch" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
      delete: {
        tags: ["recipes"],
        security: [{ cookieSession: [] }, { bearerApiKey: [] }],
        parameters: [
          { $ref: "#/components/parameters/Id" },
          {
            name: "scheduleId",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Schedule deleted" },
          "403": { $ref: "#/components/responses/Forbidden" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/webhooks/{id}/run": {
      post: {
        tags: ["execution"],
        security: [{ bearerTriggerToken: [] }, { triggerTokenHeader: [] }],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/WebhookRunRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Execution result with runId and applied timeoutMs (0 = unlimited)" },
          "400": { description: "Empty or oversized payload" },
          "429": { description: "Concurrency limit reached (RUN_CONCURRENCY_LIMITED with limit and queueMax); recorded as a failed run" },
          "504": { description: "Run timed out (RUN_TIMEOUT with timeoutMs); recorded as a failed run" },
          "401": { $ref: "#/components/responses/Unauthorized" },
          "404": { $ref: "#/components/responses/NotFound" },
        },
      },
    },
    "/api/run": {
      post: {
        tags: ["execution"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RunRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Execution result with runId and applied timeoutMs (0 = unlimited)" },
          "429": { description: "Concurrency limit reached (RUN_CONCURRENCY_LIMITED with limit and queueMax); recorded as a failed run" },
          "504": { description: "Run timed out (RUN_TIMEOUT with timeoutMs); recorded as a failed run" },
        },
      },
    },
    "/api/ask": {
      post: {
        tags: ["execution"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RunRequest" },
            },
          },
        },
        responses: {
          "200": { description: "Legacy answer response with applied timeoutMs (0 = unlimited)" },
          "429": { description: "Concurrency limit reached (RUN_CONCURRENCY_LIMITED with limit and queueMax); recorded as a failed run" },
          "504": { description: "Run timed out (RUN_TIMEOUT with timeoutMs); recorded as a failed run" },
        },
      },
    },
    "/api/runs": {
      get: {
        tags: ["execution"],
        parameters: [
          ...runSearchParameters,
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
              "Execution history searchable by keyword (space-separated terms, quoted phrases, -term exclusions, with a selectable target), recipe, status and excluded status, mode and excluded mode, actor and excluded actor kind, entry point and excluded entry point, error code and excluded error code, actor role and excluded role, run year and excluded year, combined status/mode and its exclusion, run month and excluded month, output and error length, input length, combined entry point/status and its exclusion, run year-month and excluded year-month, run weekday and excluded weekday, id, recipe id, and actor name length, combined entry point/status/mode and its exclusion, run day of month and excluded day, combined and longest id/recipe id/actor name length, combined entry point/status/mode/recorded-version presence and its exclusion, run hour and excluded hour, shortest id/recipe id/actor name length, error presence, recorded recipe version presence and value, duration, module used and excluded module, distinct module kinds, step count, and period, sortable by recency, relevance, duration, step count, recipe, or recorded version, with matching total, overall totalAll, per-choice counts computed before filtering, and retention policy (maxRuns/retentionDays, 0 disables that limit) plus prune record (totalPruned and lastPrune). Search covers retained runs only. Contradictory filter/exclusion combinations return 400.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: [
                    "runs",
                    "total",
                    "totalAll",
                    "counts",
                    "limit",
                    "offset",
                    "retention",
                  ],
                  properties: {
                    runs: { type: "array", items: { type: "object" } },
                    total: { type: "integer", minimum: 0 },
                    totalAll: { type: "integer", minimum: 0 },
                    counts: {
                      type: "object",
                      description:
                        "Per-choice counts over all retained runs, before filtering",
                      properties: {
                        statuses: { type: "array", items: { type: "object" } },
                        modes: { type: "array", items: { type: "object" } },
                        sources: { type: "array", items: { type: "object" } },
                        actorKinds: {
                          type: "array",
                          items: { type: "object" },
                        },
                        errorCodes: {
                          type: "array",
                          items: { type: "object" },
                        },
                        recipes: { type: "array", items: { type: "object" } },
                        modules: { type: "array", items: { type: "object" } },
                        errorPresence: {
                          type: "array",
                          items: { type: "object" },
                        },
                        versionPresence: {
                          type: "array",
                          items: { type: "object" },
                        },
                        roles: { type: "array", items: { type: "object" } },
                        years: { type: "array", items: { type: "object" } },
                        resultKinds: {
                          type: "array",
                          items: { type: "object" },
                        },
                        months: { type: "array", items: { type: "object" } },
                        originKinds: {
                          type: "array",
                          items: { type: "object" },
                        },
                        yearMonths: {
                          type: "array",
                          items: { type: "object" },
                        },
                        weekdays: {
                          type: "array",
                          items: { type: "object" },
                        },
                        detailCategories: {
                          type: "array",
                          items: { type: "object" },
                        },
                        days: {
                          type: "array",
                          items: { type: "object" },
                        },
                        extendedCategories: {
                          type: "array",
                          items: { type: "object" },
                        },
                        hours: {
                          type: "array",
                          items: { type: "object" },
                        },
                      },
                    },
                    limit: { type: "integer", minimum: 1, maximum: 1000 },
                    offset: { type: "integer", minimum: 0 },
                    retention: { $ref: "#/components/schemas/RunRetention" },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid search query" },
        },
      },
    },
    "/api/runs/stats": {
      get: {
        tags: ["execution"],
        parameters: [...runSearchParameters],
        responses: {
          "200": { description: "Per-recipe run statistics for matching runs" },
          "400": { description: "Invalid search query" },
        },
      },
    },
    "/api/runs/export": {
      get: {
        tags: ["execution"],
        parameters: [
          {
            name: "format",
            in: "query",
            schema: { type: "string", enum: ["json", "csv"] },
          },
          ...runSearchParameters,
        ],
        responses: {
          "200": {
            description: "Filtered execution history as a file download",
            content: {
              "application/json": {},
              "text/csv": {},
            },
          },
        },
      },
    },
    "/api/runs/{id}": {
      get: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "200": { description: "Execution detail" } },
      },
    },
    "/api/jobs": {
      get: {
        tags: ["execution"],
        parameters: [
          { name: "q", in: "query", schema: { type: "string" } },
          {
            name: "match",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "all",
                "id",
                "message",
                "recipe",
                "status",
                "error",
                "actor",
                "progress",
              ],
            },
          },
          {
            name: "status",
            in: "query",
            schema: {
              type: "string",
              enum: ["queued", "running", "completed", "failed", "cancelled"],
            },
          },
          {
            name: "errorCode",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "CANCELLED",
                "INVALID_RECIPE",
                "UPSTREAM_ERROR",
                "TIMEOUT",
                "CONCURRENCY_LIMIT",
              ],
            },
          },
          {
            name: "actorKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "webhook",
                "schedule",
                "anonymous",
                "unknown",
              ],
            },
          },
          {
            name: "excludeStatus",
            in: "query",
            schema: {
              type: "string",
              enum: ["queued", "running", "completed", "failed", "cancelled"],
            },
          },
          {
            name: "hasError",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          { name: "recipeId", in: "query", schema: { type: "string" } },
          {
            name: "minDurationMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "maxDurationMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "excludeErrorCode",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "CANCELLED",
                "INVALID_RECIPE",
                "UPSTREAM_ERROR",
                "TIMEOUT",
                "CONCURRENCY_LIMIT",
              ],
            },
          },
          {
            name: "excludeActorKind",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "member",
                "api_key",
                "webhook",
                "schedule",
                "anonymous",
                "unknown",
              ],
            },
          },
          { name: "excludeRecipeId", in: "query", schema: { type: "string" } },
          {
            name: "stage",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "queued",
                "running",
                "recording",
                "completed",
                "failed",
                "cancelled",
              ],
            },
          },
          {
            name: "excludeStage",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "queued",
                "running",
                "recording",
                "completed",
                "failed",
                "cancelled",
              ],
            },
          },
          {
            name: "minProgress",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
          },
          {
            name: "maxProgress",
            in: "query",
            schema: { type: "number", minimum: 0, maximum: 100 },
          },
          {
            name: "minWaitMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "maxWaitMs",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 86400000 },
          },
          {
            name: "lifecycle",
            in: "query",
            schema: { type: "string", enum: ["active", "finished"] },
          },
          {
            name: "cancelRequested",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "createdYear",
            in: "query",
            schema: { type: "integer", minimum: 1970, maximum: 9999 },
          },
          {
            name: "excludeCreatedYear",
            in: "query",
            schema: { type: "integer", minimum: 1970, maximum: 9999 },
          },
          { name: "actorRole", in: "query", schema: { type: "string" } },
          {
            name: "excludeActorRole",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "minMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minRecipeNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxRecipeNameLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "hasStarted",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "hasFinished",
            in: "query",
            schema: { type: "string", enum: ["true", "false"] },
          },
          {
            name: "category",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-no-error",
                "active-error",
                "finished-no-error",
                "finished-error",
              ],
            },
          },
          {
            name: "excludeCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-no-error",
                "active-error",
                "finished-no-error",
                "finished-error",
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
            name: "startedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeStartedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "finishedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "excludeFinishedMonth",
            in: "query",
            schema: { type: "string", pattern: "^(19\\d\\d|[2-9]\\d{3})-(0[1-9]|1[0-2])$" },
          },
          {
            name: "minIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minErrorLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxErrorLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minProgressMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxProgressMessageLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "stateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-no-error-no-cancel",
                "active-no-error-cancel-requested",
                "active-error-no-cancel",
                "active-error-cancel-requested",
                "finished-no-error-no-cancel",
                "finished-no-error-cancel-requested",
                "finished-error-no-cancel",
                "finished-error-cancel-requested",
              ],
            },
          },
          {
            name: "excludeStateCategory",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "active-no-error-no-cancel",
                "active-no-error-cancel-requested",
                "active-error-no-cancel",
                "active-error-cancel-requested",
                "finished-no-error-no-cancel",
                "finished-no-error-cancel-requested",
                "finished-error-no-cancel",
                "finished-error-cancel-requested",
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
            name: "startedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeStartedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "finishedWeekday",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 6 },
          },
          {
            name: "excludeFinishedWeekday",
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
            name: "startedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeStartedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "finishedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "excludeFinishedDay",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 31 },
          },
          {
            name: "minTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400000 },
          },
          {
            name: "maxTotalLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400000 },
          },
          {
            name: "minLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxLongestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "minRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxRecipeIdLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "detailCategory",
            in: "query",
            schema: { type: "string", enum: ["active-no-error-no-cancel-actor","active-no-error-no-cancel-no-actor","active-no-error-cancel-requested-actor","active-no-error-cancel-requested-no-actor","active-error-no-cancel-actor","active-error-no-cancel-no-actor","active-error-cancel-requested-actor","active-error-cancel-requested-no-actor","finished-no-error-no-cancel-actor","finished-no-error-no-cancel-no-actor","finished-no-error-cancel-requested-actor","finished-no-error-cancel-requested-no-actor","finished-error-no-cancel-actor","finished-error-no-cancel-no-actor","finished-error-cancel-requested-actor","finished-error-cancel-requested-no-actor"] },
          },
          {
            name: "excludeDetailCategory",
            in: "query",
            schema: { type: "string", enum: ["active-no-error-no-cancel-actor","active-no-error-no-cancel-no-actor","active-no-error-cancel-requested-actor","active-no-error-cancel-requested-no-actor","active-error-no-cancel-actor","active-error-no-cancel-no-actor","active-error-cancel-requested-actor","active-error-cancel-requested-no-actor","finished-no-error-no-cancel-actor","finished-no-error-no-cancel-no-actor","finished-no-error-cancel-requested-actor","finished-no-error-cancel-requested-no-actor","finished-error-no-cancel-actor","finished-error-no-cancel-no-actor","finished-error-cancel-requested-actor","finished-error-cancel-requested-no-actor"] },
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
            name: "startedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeStartedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "finishedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "excludeFinishedHour",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 23 },
          },
          {
            name: "minCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400000 },
          },
          {
            name: "maxCombinedLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 400000 },
          },
          {
            name: "minShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxShortestLength",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "extendedCategory",
            in: "query",
            schema: { type: "string", enum: ["active-no-error-no-cancel-actor-spaced","active-no-error-no-cancel-actor-compact","active-no-error-no-cancel-no-actor-spaced","active-no-error-no-cancel-no-actor-compact","active-no-error-cancel-requested-actor-spaced","active-no-error-cancel-requested-actor-compact","active-no-error-cancel-requested-no-actor-spaced","active-no-error-cancel-requested-no-actor-compact","active-error-no-cancel-actor-spaced","active-error-no-cancel-actor-compact","active-error-no-cancel-no-actor-spaced","active-error-no-cancel-no-actor-compact","active-error-cancel-requested-actor-spaced","active-error-cancel-requested-actor-compact","active-error-cancel-requested-no-actor-spaced","active-error-cancel-requested-no-actor-compact","finished-no-error-no-cancel-actor-spaced","finished-no-error-no-cancel-actor-compact","finished-no-error-no-cancel-no-actor-spaced","finished-no-error-no-cancel-no-actor-compact","finished-no-error-cancel-requested-actor-spaced","finished-no-error-cancel-requested-actor-compact","finished-no-error-cancel-requested-no-actor-spaced","finished-no-error-cancel-requested-no-actor-compact","finished-error-no-cancel-actor-spaced","finished-error-no-cancel-actor-compact","finished-error-no-cancel-no-actor-spaced","finished-error-no-cancel-no-actor-compact","finished-error-cancel-requested-actor-spaced","finished-error-cancel-requested-actor-compact","finished-error-cancel-requested-no-actor-spaced","finished-error-cancel-requested-no-actor-compact"] },
          },
          {
            name: "excludeExtendedCategory",
            in: "query",
            schema: { type: "string", enum: ["active-no-error-no-cancel-actor-spaced","active-no-error-no-cancel-actor-compact","active-no-error-no-cancel-no-actor-spaced","active-no-error-no-cancel-no-actor-compact","active-no-error-cancel-requested-actor-spaced","active-no-error-cancel-requested-actor-compact","active-no-error-cancel-requested-no-actor-spaced","active-no-error-cancel-requested-no-actor-compact","active-error-no-cancel-actor-spaced","active-error-no-cancel-actor-compact","active-error-no-cancel-no-actor-spaced","active-error-no-cancel-no-actor-compact","active-error-cancel-requested-actor-spaced","active-error-cancel-requested-actor-compact","active-error-cancel-requested-no-actor-spaced","active-error-cancel-requested-no-actor-compact","finished-no-error-no-cancel-actor-spaced","finished-no-error-no-cancel-actor-compact","finished-no-error-no-cancel-no-actor-spaced","finished-no-error-no-cancel-no-actor-compact","finished-no-error-cancel-requested-actor-spaced","finished-no-error-cancel-requested-actor-compact","finished-no-error-cancel-requested-no-actor-spaced","finished-no-error-cancel-requested-no-actor-compact","finished-error-no-cancel-actor-spaced","finished-error-no-cancel-actor-compact","finished-error-no-cancel-no-actor-spaced","finished-error-no-cancel-no-actor-compact","finished-error-cancel-requested-actor-spaced","finished-error-cancel-requested-actor-compact","finished-error-cancel-requested-no-actor-spaced","finished-error-cancel-requested-no-actor-compact"] },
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
            name: "startedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeStartedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "finishedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "excludeFinishedMinute",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 59 },
          },
          {
            name: "minLengthSpread",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "maxLengthSpread",
            in: "query",
            schema: { type: "integer", minimum: 0, maximum: 100000 },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "created-desc",
                "created-asc",
                "finished-desc",
                "finished-asc",
                "status",
                "duration-desc",
                "duration-asc",
                "relevance",
                "recipe-asc",
                "recipe-desc",
                "progress-desc",
                "progress-asc",
                "started-desc",
                "started-asc",
                "wait-desc",
                "wait-asc",
                "message-asc",
                "message-desc",
                "stage",
                "message-length-asc",
                "message-length-desc",
                "recipe-name-length-asc",
                "recipe-name-length-desc",
                "id-asc",
                "id-desc",
                "active-first",
                "finished-first",
                "error-first",
                "no-error-first",
                "category",
                "category-desc",
                "created-month-asc",
                "created-month-desc",
                "started-month-asc",
                "started-month-desc",
                "finished-month-asc",
                "finished-month-desc",
                "id-length-asc",
                "id-length-desc",
                "error-length-asc",
                "error-length-desc",
                "progress-message-length-asc",
                "progress-message-length-desc",
                "state-category",
                "state-category-desc",
                "created-weekday-asc",
                "created-weekday-desc",
                "started-weekday-asc",
                "started-weekday-desc",
                "finished-weekday-asc",
                "finished-weekday-desc",
                "created-day-asc",
                "created-day-desc",
                "started-day-asc",
                "started-day-desc",
                "finished-day-asc",
                "finished-day-desc",
                "total-length-asc",
                "total-length-desc",
                "longest-length-asc",
                "longest-length-desc",
                "recipe-id-length-asc",
                "recipe-id-length-desc",
                "detail-category",
                "detail-category-desc",
                "created-hour-asc",
                "created-hour-desc",
                "started-hour-asc",
                "started-hour-desc",
                "finished-hour-asc",
                "finished-hour-desc",
                "combined-length-asc",
                "combined-length-desc",
                "shortest-length-asc",
                "shortest-length-desc",
                "extended-category",
                "extended-category-desc",
                "created-minute-asc",
                "created-minute-desc",
                "started-minute-asc",
                "started-minute-desc",
                "finished-minute-asc",
                "finished-minute-desc",
                "length-spread-asc",
                "length-spread-desc",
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
            name: "startedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "startedTo",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "finishedFrom",
            in: "query",
            schema: { type: "string", format: "date-time" },
          },
          {
            name: "finishedTo",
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
              "Job list optionally filtered by keyword (space-separated terms, quoted phrases, -term exclusion; target selectable among id, message, recipe id/name, status, error, actor, progress), status, excluded status, error code, excluded error code, error presence, actor kind, excluded actor kind, recipe id, excluded recipe id, progress stage, excluded progress stage, progress range, wait range, active/finished lifecycle, cancel-request presence, created year, excluded created year, actor role, excluded actor role, message length range, recipe name length range, started presence, finished presence, category (active/finished by error presence), excluded category, created month, excluded created month, started month, excluded started month, finished month, excluded finished month, state category (active/finished by error presence by cancel-request presence), excluded state category, created weekday, excluded created weekday, started weekday, excluded started weekday, finished weekday, excluded finished weekday, created day, excluded created day, started day, excluded started day, finished day, excluded finished day (weekdays and days in UTC; unrecorded jobs excluded from weekday/day filters but kept by exclusions and last in weekday/day sorts), id length range, error message length range, progress message length range, total length range, longest item length range, recipe id length range, detail category (active/finished by error presence by cancel-request presence by actor record presence), excluded detail category, created hour, excluded created hour, started hour, excluded started hour, finished hour, excluded finished hour (hours in UTC; unrecorded jobs excluded from hour filters but kept by exclusions and last in hour sorts), combined message, recipe name, id and recipe id length range, shortest item length range, extended category (detail category by message spacing), excluded extended category, created minute, excluded created minute, started minute, excluded started minute, finished minute, excluded finished minute (minutes in UTC; unrecorded jobs excluded from minute filters but kept by exclusions and last in minute sorts), message, recipe name, id and recipe id length spread range, duration range, created period, started period, and finished period and sorted (default is created descending; relevance weighs recipe, id, message, status, error, actor, progress; unstarted/unfinished jobs last for started/wait/finished/duration sorts), with total, totalAll, per-status, per-error-code, per-actor-kind, per-recipe, error-presence, per-stage, per-lifecycle, cancel-request, per-created-year, per-actor-role, started-presence, finished-presence, per-category, per-created-month, per-started-month, per-finished-month, per-state-category, per-created-weekday, per-started-weekday, per-finished-weekday, per-created-day, per-started-day, per-finished-day, per-detail-category, per-created-hour, per-started-hour, per-finished-hour, per-extended-category, per-created-minute, per-started-minute, and per-finished-minute counts computed before filtering, and the retention policy; finished jobs (completed, failed, cancelled) are persisted and survive restarts. Job entries include recipeId and recipeName but not the recipe body.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: [
                    "jobs",
                    "total",
                    "totalAll",
                    "statuses",
                    "errorCodes",
                    "actorKinds",
                    "recipes",
                    "errorPresence",
                    "stages",
                    "lifecycles",
                    "cancelRequests",
                    "years",
                    "actorRoles",
                    "startedPresence",
                    "finishedPresence",
                    "categories",
                    "createdMonths",
                    "startedMonths",
                    "finishedMonths",
                    "stateCategories",
                    "createdWeekdays",
                    "startedWeekdays",
                    "finishedWeekdays",
                    "createdDays",
                    "startedDays",
                    "finishedDays",
                    "detailCategories",
                    "createdHours",
                    "startedHours",
                    "finishedHours",
                    "extendedCategories",
                    "createdMinutes",
                    "startedMinutes",
                    "finishedMinutes",
                    "retention",
                  ],
                  properties: {
                    jobs: { type: "array", items: { type: "object" } },
                    total: { type: "integer", minimum: 0 },
                    totalAll: { type: "integer", minimum: 0 },
                    statuses: {
                      type: "array",
                      items: { type: "object" },
                    },
                    errorCodes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    actorKinds: {
                      type: "array",
                      items: { type: "object" },
                    },
                    recipes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    errorPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    stages: {
                      type: "array",
                      items: { type: "object" },
                    },
                    lifecycles: {
                      type: "array",
                      items: { type: "object" },
                    },
                    cancelRequests: {
                      type: "array",
                      items: { type: "object" },
                    },
                    years: { type: "array", items: { type: "object" } },
                    actorRoles: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedPresence: {
                      type: "array",
                      items: { type: "object" },
                    },
                    categories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedMonths: {
                      type: "array",
                      items: { type: "object" },
                    },
                    stateCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedWeekdays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedDays: {
                      type: "array",
                      items: { type: "object" },
                    },
                    detailCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedHours: {
                      type: "array",
                      items: { type: "object" },
                    },
                    extendedCategories: {
                      type: "array",
                      items: { type: "object" },
                    },
                    createdMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    startedMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    finishedMinutes: {
                      type: "array",
                      items: { type: "object" },
                    },
                    retention: { $ref: "#/components/schemas/JobRetention" },
                  },
                },
              },
            },
          },
          "400": { description: "Invalid job list filter" },
        },
      },
      post: {
        tags: ["execution"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RunRequest" },
            },
          },
        },
        responses: { "202": { description: "Job accepted" } },
      },
    },
    "/api/jobs/{id}": {
      get: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "200": { description: "Job status" } },
      },
    },
    "/api/jobs/{id}/events": {
      get: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: {
          "200": {
            description: "Server-sent progress events",
            content: { "text/event-stream": {} },
          },
        },
      },
    },
    "/api/jobs/{id}/cancel": {
      post: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "200": { description: "Cancellation requested" } },
      },
    },
    "/api/jobs/{id}/retry": {
      post: {
        tags: ["execution"],
        parameters: [{ $ref: "#/components/parameters/Id" }],
        responses: { "202": { description: "Retry accepted" } },
      },
    },
  },
  components: {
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
      MarketplaceModule: {
        type: "object",
        required: [
          "id",
          "name",
          "version",
          "category",
          "description",
          "author",
          "license",
          "repository",
          "tags",
          "inputs",
          "outputs",
          "source",
          "available",
        ],
        properties: {
          id: { type: "string" },
          moduleId: {
            type: "string",
            description: "Mapped registered module ID, when available",
          },
          name: { type: "string" },
          version: { type: "string" },
          category: {
            type: "string",
            enum: [
              "input",
              "knowledge",
              "reasoning",
              "transform",
              "control",
              "output",
            ],
          },
          description: { type: "string" },
          author: { type: "string" },
          license: { type: "string" },
          repository: { type: "string", format: "uri" },
          tags: { type: "array", items: { type: "string" } },
          inputs: { type: "array", items: { type: "object" } },
          outputs: { type: "array", items: { type: "object" } },
          source: { type: "string", enum: ["bundled", "external"] },
          available: {
            type: "boolean",
            description:
              "True only when moduleId maps to a registered module that can be added to a recipe",
          },
        },
      },
      MarketplaceResponse: {
        type: "object",
        required: [
          "modules",
          "catalog",
          "total",
          "totalAll",
          "categories",
          "tags",
          "authors",
          "licenses",
          "versions",
          "counts",
        ],
        properties: {
          modules: {
            type: "array",
            items: { $ref: "#/components/schemas/MarketplaceModule" },
          },
          catalog: {
            type: "object",
            required: ["external", "externalCount", "rejectedCount"],
            properties: {
              external: {
                type: "string",
                enum: ["disabled", "ok", "failed"],
              },
              externalCount: { type: "integer", minimum: 0 },
              rejectedCount: { type: "integer", minimum: 0 },
              fetchedAt: { type: "string", format: "date-time" },
              source: {
                type: "string",
                description: "Catalog source URL without query or credentials",
              },
            },
          },
          total: { type: "integer", minimum: 0 },
          totalAll: { type: "integer", minimum: 0 },
          categories: {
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
          tags: {
            type: "array",
            items: {
              type: "object",
              required: ["tag", "count"],
              properties: {
                tag: { type: "string" },
                count: { type: "integer", minimum: 0 },
              },
            },
          },
          authors: {
            type: "array",
            items: {
              type: "object",
              required: ["author", "count"],
              properties: {
                author: { type: "string" },
                count: { type: "integer", minimum: 0 },
              },
            },
          },
          licenses: {
            type: "array",
            items: {
              type: "object",
              required: ["license", "count"],
              properties: {
                license: { type: "string" },
                count: { type: "integer", minimum: 0 },
              },
            },
          },
          versions: {
            type: "array",
            items: {
              type: "object",
              required: ["version", "count"],
              properties: {
                version: { type: "string" },
                count: { type: "integer", minimum: 0 },
              },
            },
          },
          counts: {
            type: "object",
            description:
              "Option counts computed before filtering (source, availability, tag presence, linked-module presence, required-input presence, composite profiles, input/output shapes, detail categories)",
            required: [
              "source",
              "available",
              "tags",
              "linked",
              "requiredInput",
              "profiles",
              "shapes",
              "detailCategories",
            ],
            properties: {
              source: {
                type: "object",
                required: ["bundled", "external"],
                properties: {
                  bundled: { type: "integer", minimum: 0 },
                  external: { type: "integer", minimum: 0 },
                },
              },
              available: {
                type: "object",
                required: ["available", "unavailable"],
                properties: {
                  available: { type: "integer", minimum: 0 },
                  unavailable: { type: "integer", minimum: 0 },
                },
              },
              tags: {
                type: "object",
                required: ["with", "without"],
                properties: {
                  with: { type: "integer", minimum: 0 },
                  without: { type: "integer", minimum: 0 },
                },
              },
              linked: {
                type: "object",
                required: ["with", "without"],
                properties: {
                  with: { type: "integer", minimum: 0 },
                  without: { type: "integer", minimum: 0 },
                },
              },
              requiredInput: {
                type: "object",
                required: ["with", "without"],
                properties: {
                  with: { type: "integer", minimum: 0 },
                  without: { type: "integer", minimum: 0 },
                },
              },
              profiles: {
                type: "object",
                required: [
                  "bundledAvailable",
                  "bundledUnavailable",
                  "externalAvailable",
                  "externalUnavailable",
                ],
                properties: {
                  bundledAvailable: { type: "integer", minimum: 0 },
                  bundledUnavailable: { type: "integer", minimum: 0 },
                  externalAvailable: { type: "integer", minimum: 0 },
                  externalUnavailable: { type: "integer", minimum: 0 },
                },
              },
              detailCategories: {
                type: "object",
                required: ["bundledAvailableTagged", "bundledAvailableUntagged", "bundledUnavailableTagged", "bundledUnavailableUntagged", "externalAvailableTagged", "externalAvailableUntagged", "externalUnavailableTagged", "externalUnavailableUntagged"],
                properties: {
                  bundledAvailableTagged: { type: "integer", minimum: 0 },
                  bundledAvailableUntagged: { type: "integer", minimum: 0 },
                  bundledUnavailableTagged: { type: "integer", minimum: 0 },
                  bundledUnavailableUntagged: { type: "integer", minimum: 0 },
                  externalAvailableTagged: { type: "integer", minimum: 0 },
                  externalAvailableUntagged: { type: "integer", minimum: 0 },
                  externalUnavailableTagged: { type: "integer", minimum: 0 },
                  externalUnavailableUntagged: { type: "integer", minimum: 0 },
                },
              },
              shapes: {
                type: "object",
                required: ["multiMulti", "multiSingle", "multiNone", "singleMulti", "singleSingle", "singleNone", "noneMulti", "noneSingle", "noneNone"],
                properties: {
                  multiMulti: { type: "integer", minimum: 0 },
                  multiSingle: { type: "integer", minimum: 0 },
                  multiNone: { type: "integer", minimum: 0 },
                  singleMulti: { type: "integer", minimum: 0 },
                  singleSingle: { type: "integer", minimum: 0 },
                  singleNone: { type: "integer", minimum: 0 },
                  noneMulti: { type: "integer", minimum: 0 },
                  noneSingle: { type: "integer", minimum: 0 },
                  noneNone: { type: "integer", minimum: 0 },
                },
              },
            },
          },
        },
      },
      Register: {
        type: "object",
        required: ["email", "password", "name"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string", minLength: 8 },
          name: { type: "string", minLength: 1 },
        },
      },
      Login: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email" },
          password: { type: "string" },
          totpCode: {
            type: "string",
            maxLength: 64,
            description:
              "Authenticator code or single-use recovery code; required only when two-factor authentication is enabled",
          },
        },
      },
      TotpStatus: {
        type: "object",
        required: [
          "enabled",
          "enabledAt",
          "recoveryCodesRemaining",
          "setupPending",
        ],
        properties: {
          enabled: { type: "boolean" },
          enabledAt: { type: ["string", "null"], format: "date-time" },
          recoveryCodesRemaining: { type: "integer", minimum: 0 },
          setupPending: { type: "boolean" },
        },
      },
      TotpSetup: {
        type: "object",
        required: ["password"],
        additionalProperties: false,
        properties: {
          password: { type: "string", minLength: 1, maxLength: 200 },
        },
      },
      TotpEnable: {
        type: "object",
        required: ["code"],
        additionalProperties: false,
        properties: {
          code: { type: "string", minLength: 1, maxLength: 64 },
        },
      },
      TotpConfirm: {
        type: "object",
        required: ["password", "code"],
        additionalProperties: false,
        properties: {
          password: { type: "string", minLength: 1, maxLength: 200 },
          code: { type: "string", minLength: 1, maxLength: 64 },
        },
      },
      AcceptInvitation: {
        type: "object",
        required: ["token", "password"],
        properties: {
          token: { type: "string" },
          password: { type: "string", minLength: 8 },
        },
      },
      Session: {
        type: "object",
        required: [
          "id",
          "current",
          "createdAt",
          "lastUsedAt",
          "expiresAt",
          "userAgent",
        ],
        properties: {
          id: { type: "string" },
          current: { type: "boolean" },
          createdAt: {
            type: ["string", "null"],
            format: "date-time",
            description: "Null for sessions issued before session listing",
          },
          lastUsedAt: { type: ["string", "null"], format: "date-time" },
          expiresAt: { type: "string", format: "date-time" },
          userAgent: { type: ["string", "null"] },
        },
      },
      PasswordChange: {
        type: "object",
        required: ["currentPassword", "newPassword"],
        additionalProperties: false,
        properties: {
          currentPassword: { type: "string", minLength: 1, maxLength: 200 },
          newPassword: { type: "string", minLength: 8, maxLength: 200 },
        },
      },
      Invitation: {
        type: "object",
        required: ["email", "name", "role"],
        properties: {
          email: { type: "string", format: "email" },
          name: { type: "string" },
          role: { type: "string", enum: ["editor", "viewer"] },
        },
      },
      PendingInvitation: {
        type: "object",
        required: ["email", "name", "role", "createdAt", "expiresAt", "status"],
        properties: {
          email: { type: "string", format: "email" },
          name: { type: "string" },
          role: { type: "string", enum: ["editor", "viewer"] },
          createdAt: {
            type: ["string", "null"],
            format: "date-time",
            description:
              "Null for invitations issued before invitation listing",
          },
          expiresAt: { type: "string", format: "date-time" },
          status: { type: "string", enum: ["active", "expired"] },
        },
      },
      InvitationCreated: {
        type: "object",
        required: ["invitation", "mail"],
        properties: {
          invitation: {
            type: "object",
            required: ["email", "name", "role", "expiresAt"],
            properties: {
              email: { type: "string", format: "email" },
              name: { type: "string" },
              role: { type: "string", enum: ["editor", "viewer"] },
              expiresAt: { type: "string", format: "date-time" },
              token: {
                type: "string",
                description: "Present only outside production",
              },
            },
          },
          mail: {
            type: "object",
            required: ["status"],
            properties: {
              status: {
                type: "string",
                enum: ["disabled", "sent", "failed"],
              },
            },
          },
        },
      },
      RoleUpdate: {
        type: "object",
        required: ["role"],
        properties: { role: { type: "string", enum: ["editor", "viewer"] } },
      },
      ApiKeyScope: {
        type: "string",
        enum: ["read", "run", "write", "admin"],
        description:
          "read: read recipes, runs, jobs, and catalog. run: execute (implies read). write: create/update/delete recipes and schedules (implies read). admin: workspace management including members, invitations, API keys, audit log, backup/restore, and webhook triggers (implies all).",
      },
      ApiKeyCreate: {
        type: "object",
        required: ["name"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80 },
          scopes: {
            type: "array",
            minItems: 1,
            maxItems: 4,
            uniqueItems: true,
            items: { $ref: "#/components/schemas/ApiKeyScope" },
          },
          rateLimitPerMinute: {
            type: "integer",
            minimum: 1,
            maximum: 10000,
            description:
              "Optional per-key rate limit in requests per fixed one-minute window, counted for API requests authenticated with this key (public info, auth routes, and webhook trigger runs excluded). Omit for no per-key limit; the per-IP limits still apply.",
          },
        },
      },
      ApiKey: {
        type: "object",
        required: [
          "id",
          "name",
          "prefix",
          "scopes",
          "rateLimitPerMinute",
          "createdAt",
        ],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          prefix: { type: "string" },
          scopes: {
            type: "array",
            items: { $ref: "#/components/schemas/ApiKeyScope" },
          },
          rateLimitPerMinute: {
            type: ["integer", "null"],
            minimum: 1,
            maximum: 10000,
            description:
              "Per-key rate limit in requests per minute, or null when the key has no per-key limit",
          },
          createdAt: { type: "string", format: "date-time" },
          lastUsedAt: { type: "string", format: "date-time" },
          revokedAt: { type: "string", format: "date-time" },
        },
      },
      RecipeNode: {
        type: "object",
        required: ["id", "moduleId"],
        properties: {
          id: { type: "string" },
          moduleId: { type: "string" },
          config: { type: "object", additionalProperties: { type: "string" } },
        },
      },
      Recipe: {
        type: "object",
        required: ["id", "name", "description", "nodes"],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          tags: {
            type: "array",
            maxItems: 10,
            items: { type: "string", maxLength: 40 },
            description: "Organization tags; trimmed and de-duplicated on save",
          },
          timeoutMs: {
            type: "integer",
            minimum: 0,
            maximum: 3600000,
            description:
              "Overall run timeout in ms; 0 disables, omitted uses the server default (MOJULE_RUN_TIMEOUT_MS)",
          },
          nodes: {
            type: "array",
            items: { $ref: "#/components/schemas/RecipeNode" },
          },
          // 🕘 保存済みレシピの応答にだけ付く現在の版と日時。
          version: { type: "integer", minimum: 1 },
          // 📌 ワークスペース共有のお気に入り（ピン留め）。
          pinned: { type: "boolean" },
          pinnedAt: { type: "string", format: "date-time" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      RecipeVersion: {
        type: "object",
        required: ["version", "savedAt", "source", "recipe"],
        properties: {
          version: { type: "integer", minimum: 1 },
          savedAt: { type: "string", format: "date-time" },
          source: { type: "string", enum: ["save", "restore"] },
          restoredFromVersion: { type: "integer", minimum: 1 },
          recipe: { $ref: "#/components/schemas/Recipe" },
        },
      },
      RecipeVersionHistory: {
        type: "object",
        required: [
          "recipeId",
          "currentVersion",
          "versions",
          "total",
          "totalAll",
          "sources",
          "states",
          "modules",
          "tags",
          "descriptions",
          "tagPresence",
          "timeouts",
          "years",
          "lifecycles",
          "months",
          "categories",
          "savedYearMonths",
          "detailCategories",
          "savedWeekdays",
          "savedDays",
          "extendedCategories",
          "savedHours",
        ],
        properties: {
          recipeId: { type: "string" },
          currentVersion: { type: "integer", minimum: 1 },
          versions: {
            type: "array",
            items: { $ref: "#/components/schemas/RecipeVersion" },
          },
          total: { type: "integer", minimum: 0 },
          totalAll: { type: "integer", minimum: 0 },
          sources: { type: "array", items: { type: "object" } },
          states: { type: "array", items: { type: "object" } },
          modules: { type: "array", items: { type: "object" } },
          tags: { type: "array", items: { type: "object" } },
          descriptions: { type: "array", items: { type: "object" } },
          tagPresence: { type: "array", items: { type: "object" } },
          timeouts: { type: "array", items: { type: "object" } },
          years: { type: "array", items: { type: "object" } },
          lifecycles: { type: "array", items: { type: "object" } },
          months: { type: "array", items: { type: "object" } },
          categories: { type: "array", items: { type: "object" } },
          savedYearMonths: { type: "array", items: { type: "object" } },
          detailCategories: { type: "array", items: { type: "object" } },
          savedWeekdays: { type: "array", items: { type: "object" } },
          savedDays: { type: "array", items: { type: "object" } },
          extendedCategories: {
            type: "array",
            items: { type: "object" },
          },
          savedHours: { type: "array", items: { type: "object" } },
        },
      },
      TriggerCreate: {
        type: "object",
        required: ["name"],
        properties: { name: { type: "string", minLength: 1, maxLength: 80 } },
      },
      WebhookTrigger: {
        type: "object",
        required: ["id", "recipeId", "name", "prefix", "createdAt"],
        properties: {
          id: { type: "string" },
          recipeId: { type: "string" },
          name: { type: "string" },
          prefix: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          lastUsedAt: { type: "string", format: "date-time" },
          revokedAt: { type: "string", format: "date-time" },
        },
      },
      TriggerCreated: {
        type: "object",
        required: ["trigger", "token", "path"],
        properties: {
          trigger: { $ref: "#/components/schemas/WebhookTrigger" },
          token: {
            type: "string",
            description: "Raw trigger token, shown only at issuance",
          },
          path: { type: "string", description: "Webhook run path" },
        },
      },
      WebhookRunRequest: {
        type: "object",
        description:
          "Either { message } or an arbitrary JSON payload; without message the whole payload is stringified as the recipe input (max 12000 chars).",
        properties: { message: { type: "string", minLength: 1 } },
        additionalProperties: true,
      },
      ScheduleCreate: {
        type: "object",
        required: ["name", "message", "intervalMinutes"],
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80 },
          message: { type: "string", minLength: 1, maxLength: 12000 },
          intervalMinutes: { type: "integer", minimum: 1, maximum: 10080 },
          enabled: { type: "boolean", default: true },
          startsAt: {
            type: "string",
            format: "date-time",
            description:
              "First run time; a past value runs once at the next check",
          },
        },
      },
      ScheduleUpdate: {
        type: "object",
        additionalProperties: false,
        properties: {
          name: { type: "string", minLength: 1, maxLength: 80 },
          message: { type: "string", minLength: 1, maxLength: 12000 },
          intervalMinutes: { type: "integer", minimum: 1, maximum: 10080 },
          enabled: { type: "boolean" },
          startsAt: { type: "string", format: "date-time" },
        },
      },
      RecipeSchedule: {
        type: "object",
        required: [
          "id",
          "recipeId",
          "name",
          "message",
          "intervalMinutes",
          "enabled",
          "nextRunAt",
          "createdAt",
          "updatedAt",
        ],
        properties: {
          id: { type: "string" },
          recipeId: { type: "string" },
          name: { type: "string" },
          message: { type: "string" },
          intervalMinutes: { type: "integer" },
          enabled: { type: "boolean" },
          nextRunAt: { type: "string", format: "date-time" },
          lastRunAt: { type: "string", format: "date-time" },
          lastStatus: {
            type: "string",
            enum: ["success", "failed", "skipped"],
          },
          lastError: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
        },
      },
      WorkspaceBackup: {
        type: "object",
        required: [
          "schemaVersion",
          "exportedAt",
          "workspace",
          "recipes",
          "schedules",
          "runs",
          "members",
        ],
        additionalProperties: false,
        properties: {
          schemaVersion: { type: "integer", enum: [1] },
          exportedAt: { type: "string", format: "date-time" },
          appVersion: { type: "string" },
          workspace: {
            type: "object",
            required: ["name"],
            additionalProperties: false,
            properties: { name: { type: "string" } },
          },
          recipes: {
            type: "array",
            maxItems: 500,
            items: { $ref: "#/components/schemas/BackupRecipe" },
          },
          schedules: {
            type: "array",
            maxItems: 1000,
            items: { $ref: "#/components/schemas/RecipeSchedule" },
          },
          runs: { type: "array", maxItems: 1000, items: { type: "object" } },
          members: {
            type: "array",
            maxItems: 500,
            description: "Reference metadata only; never restored as accounts",
            items: {
              type: "object",
              required: ["name", "email", "role"],
              additionalProperties: false,
              properties: {
                name: { type: "string" },
                email: { type: "string", format: "email" },
                role: { type: "string", enum: ["owner", "editor", "viewer"] },
              },
            },
          },
          excluded: {
            type: "array",
            items: { type: "string" },
            description:
              "Categories deliberately left out of the backup (secrets)",
          },
        },
      },
      BackupRecipe: {
        type: "object",
        required: [
          "id",
          "name",
          "description",
          "nodes",
          "createdAt",
          "updatedAt",
          "version",
        ],
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          tags: {
            type: "array",
            maxItems: 10,
            items: { type: "string", maxLength: 40 },
          },
          timeoutMs: {
            type: "integer",
            minimum: 0,
            maximum: 3600000,
            description:
              "Overall run timeout in ms; 0 disables, omitted uses the server default (MOJULE_RUN_TIMEOUT_MS)",
          },
          nodes: {
            type: "array",
            items: { $ref: "#/components/schemas/RecipeNode" },
          },
          createdAt: { type: "string", format: "date-time" },
          updatedAt: { type: "string", format: "date-time" },
          version: { type: "integer", minimum: 1 },
          pinned: { type: "boolean" },
          pinnedAt: { type: "string", format: "date-time" },
          history: {
            type: "array",
            maxItems: 20,
            items: { $ref: "#/components/schemas/RecipeVersion" },
          },
        },
      },
      RecipeExport: {
        type: "object",
        required: ["schemaVersion", "kind", "exportedAt", "recipe"],
        additionalProperties: false,
        properties: {
          schemaVersion: { type: "integer", enum: [1] },
          kind: { type: "string", enum: ["mojule.recipe"] },
          exportedAt: { type: "string", format: "date-time" },
          appVersion: { type: "string" },
          recipe: { $ref: "#/components/schemas/BackupRecipe" },
          excluded: {
            type: "array",
            items: { type: "string" },
            description:
              "Categories deliberately left out of the export (webhook triggers and schedules)",
          },
        },
      },
      WorkspaceRestore: {
        type: "object",
        required: ["restore"],
        properties: {
          restore: {
            type: "object",
            required: [
              "mode",
              "workspace",
              "recipes",
              "schedules",
              "runs",
              "members",
              "rejectedCount",
              "rejected",
            ],
            properties: {
              mode: { type: "string", enum: ["skip", "overwrite"] },
              workspace: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  nameUpdated: { type: "boolean" },
                },
              },
              recipes: { $ref: "#/components/schemas/RestoreCounts" },
              schedules: {
                allOf: [{ $ref: "#/components/schemas/RestoreCounts" }],
                properties: { disabledOnImport: { type: "boolean" } },
              },
              runs: { $ref: "#/components/schemas/RestoreCounts" },
              members: {
                type: "object",
                properties: { skipped: { type: "integer", minimum: 0 } },
              },
              rejectedCount: { type: "integer", minimum: 0 },
              rejected: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    kind: { type: "string" },
                    index: { type: "integer", minimum: 0 },
                    reason: { type: "string" },
                  },
                },
              },
            },
          },
        },
      },
      RestoreCounts: {
        type: "object",
        required: ["imported", "overwritten", "skipped"],
        properties: {
          imported: { type: "integer", minimum: 0 },
          overwritten: { type: "integer", minimum: 0 },
          skipped: { type: "integer", minimum: 0 },
        },
      },
      AuditLog: {
        type: "object",
        required: ["entries", "total", "totalAll", "counts", "limit", "offset"],
        properties: {
          total: { type: "integer", minimum: 0 },
          totalAll: { type: "integer", minimum: 0 },
          counts: {
            type: "object",
            description:
              "Per-option counts over all visible entries, counted before filtering",
            properties: {
              actionGroups: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    group: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              actions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    action: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              actorRoles: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    role: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              actors: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    actor: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              hasTarget: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: { type: "string", enum: ["yes", "no"] },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              hasDetail: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: { type: "string", enum: ["yes", "no"] },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              years: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    year: { type: "integer" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              scopes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: {
                      type: "string",
                      enum: ["workspace", "local"],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              recordKinds: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: {
                      type: "string",
                      enum: [
                        "workspace-complete",
                        "workspace-partial",
                        "workspace-bare",
                        "local-complete",
                        "local-partial",
                        "local-bare",
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              months: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    month: { type: "integer", minimum: 1, maximum: 12 },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              weekdays: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    weekday: { type: "integer", minimum: 0, maximum: 6 },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              actorPresence: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: { type: "string", enum: ["yes", "no"] },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              categories: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    value: {
                      type: "string",
                      enum: [
                        "owner-complete",
                        "owner-partial",
                        "owner-bare",
                        "editor-complete",
                        "editor-partial",
                        "editor-bare",
                        "viewer-complete",
                        "viewer-partial",
                        "viewer-bare",
                        "local-complete",
                        "local-partial",
                        "local-bare",
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              yearMonths: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    yearMonth: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              days: {
                type: "array",
                items: {
                  type: "object",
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
                  properties: {
                    value: {
                      type: "string",
                      enum: [
                        "workspace-owner-complete",
                        "workspace-owner-partial",
                        "workspace-owner-bare",
                        "workspace-editor-complete",
                        "workspace-editor-partial",
                        "workspace-editor-bare",
                        "workspace-viewer-complete",
                        "workspace-viewer-partial",
                        "workspace-viewer-bare",
                        "workspace-local-complete",
                        "workspace-local-partial",
                        "workspace-local-bare",
                        "local-owner-complete",
                        "local-owner-partial",
                        "local-owner-bare",
                        "local-editor-complete",
                        "local-editor-partial",
                        "local-editor-bare",
                        "local-viewer-complete",
                        "local-viewer-partial",
                        "local-viewer-bare",
                        "local-local-complete",
                        "local-local-partial",
                        "local-local-bare"
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              hours: {
                type: "array",
                items: {
                  type: "object",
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
                  properties: {
                    value: {
                      type: "string",
                      enum: [
                        "workspace-owner-complete",
                        "workspace-owner-target-only",
                        "workspace-owner-detail-only",
                        "workspace-owner-bare",
                        "workspace-editor-complete",
                        "workspace-editor-target-only",
                        "workspace-editor-detail-only",
                        "workspace-editor-bare",
                        "workspace-viewer-complete",
                        "workspace-viewer-target-only",
                        "workspace-viewer-detail-only",
                        "workspace-viewer-bare",
                        "workspace-local-complete",
                        "workspace-local-target-only",
                        "workspace-local-detail-only",
                        "workspace-local-bare",
                        "local-owner-complete",
                        "local-owner-target-only",
                        "local-owner-detail-only",
                        "local-owner-bare",
                        "local-editor-complete",
                        "local-editor-target-only",
                        "local-editor-detail-only",
                        "local-editor-bare",
                        "local-viewer-complete",
                        "local-viewer-target-only",
                        "local-viewer-detail-only",
                        "local-viewer-bare",
                        "local-local-complete",
                        "local-local-target-only",
                        "local-local-detail-only",
                        "local-local-bare"
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              minutes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    minute: { type: "integer", minimum: 0, maximum: 59 },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
            },
          },
          limit: { type: "integer", minimum: 1, maximum: 200 },
          offset: { type: "integer", minimum: 0 },
          entries: {
            type: "array",
            items: {
              type: "object",
              required: ["id", "createdAt", "action", "actor", "workspaceId"],
              properties: {
                id: { type: "string" },
                createdAt: { type: "string", format: "date-time" },
                action: { type: "string" },
                actor: {
                  type: ["object", "null"],
                  description:
                    "Operator; null for unauthenticated local operations",
                  properties: {
                    id: { type: "string" },
                    name: { type: "string" },
                    role: {
                      type: "string",
                      enum: ["owner", "editor", "viewer"],
                    },
                  },
                },
                workspaceId: { type: ["string", "null"] },
                target: { type: "string" },
                detail: { type: "string" },
              },
            },
          },
        },
      },
      UsageSummary: {
        type: "object",
        required: [
          "period",
          "totals",
          "members",
          "apiKeys",
          "unattributed",
          "counts",
        ],
        properties: {
          period: {
            type: "object",
            required: ["from", "to"],
            properties: {
              from: { type: ["string", "null"], format: "date-time" },
              to: { type: ["string", "null"], format: "date-time" },
            },
          },
          totals: {
            type: "object",
            required: [
              "total",
              "success",
              "failed",
              "successRate",
              "averageDurationMs",
              "lastRunAt",
              "modes",
            ],
            properties: {
              total: { type: "integer", minimum: 0 },
              success: { type: "integer", minimum: 0 },
              failed: { type: "integer", minimum: 0 },
              successRate: { type: "number", minimum: 0, maximum: 1 },
              averageDurationMs: { type: "integer", minimum: 0 },
              lastRunAt: { type: ["string", "null"], format: "date-time" },
              modes: {
                type: "object",
                required: ["demo", "llm"],
                properties: {
                  demo: { type: "integer", minimum: 0 },
                  llm: { type: "integer", minimum: 0 },
                },
              },
            },
          },
          members: {
            type: "array",
            items: {
              allOf: [
                {
            type: "object",
            required: [
              "total",
              "success",
              "failed",
              "successRate",
              "averageDurationMs",
              "lastRunAt",
              "modes",
            ],
            properties: {
              total: { type: "integer", minimum: 0 },
              success: { type: "integer", minimum: 0 },
              failed: { type: "integer", minimum: 0 },
              successRate: { type: "number", minimum: 0, maximum: 1 },
              averageDurationMs: { type: "integer", minimum: 0 },
              lastRunAt: { type: ["string", "null"], format: "date-time" },
              modes: {
                type: "object",
                required: ["demo", "llm"],
                properties: {
                  demo: { type: "integer", minimum: 0 },
                  llm: { type: "integer", minimum: 0 },
                },
              },
            },
          },
                {
                  type: "object",
                  required: ["userId", "name", "role"],
                  properties: {
                    userId: { type: "string" },
                    name: { type: "string" },
                    role: {
                      type: ["string", "null"],
                      enum: ["owner", "editor", "viewer", null],
                    },
                  },
                },
              ],
            },
          },
          apiKeys: {
            type: "array",
            items: {
              allOf: [
                {
            type: "object",
            required: [
              "total",
              "success",
              "failed",
              "successRate",
              "averageDurationMs",
              "lastRunAt",
              "modes",
            ],
            properties: {
              total: { type: "integer", minimum: 0 },
              success: { type: "integer", minimum: 0 },
              failed: { type: "integer", minimum: 0 },
              successRate: { type: "number", minimum: 0, maximum: 1 },
              averageDurationMs: { type: "integer", minimum: 0 },
              lastRunAt: { type: ["string", "null"], format: "date-time" },
              modes: {
                type: "object",
                required: ["demo", "llm"],
                properties: {
                  demo: { type: "integer", minimum: 0 },
                  llm: { type: "integer", minimum: 0 },
                },
              },
            },
          },
                {
                  type: "object",
                  required: ["apiKeyId", "name", "prefix"],
                  properties: {
                    apiKeyId: { type: "string" },
                    name: { type: "string" },
                    prefix: { type: ["string", "null"] },
                  },
                },
              ],
            },
          },
          unattributed: {
            allOf: [
              {
            type: "object",
            required: [
              "total",
              "success",
              "failed",
              "successRate",
              "averageDurationMs",
              "lastRunAt",
              "modes",
            ],
            properties: {
              total: { type: "integer", minimum: 0 },
              success: { type: "integer", minimum: 0 },
              failed: { type: "integer", minimum: 0 },
              successRate: { type: "number", minimum: 0, maximum: 1 },
              averageDurationMs: { type: "integer", minimum: 0 },
              lastRunAt: { type: ["string", "null"], format: "date-time" },
              modes: {
                type: "object",
                required: ["demo", "llm"],
                properties: {
                  demo: { type: "integer", minimum: 0 },
                  llm: { type: "integer", minimum: 0 },
                },
              },
            },
          },
              {
                type: "object",
                required: ["byKind"],
                properties: {
                  byKind: {
                    type: "array",
                    items: {
                      type: "object",
                      required: ["kind", "total"],
                      properties: {
                        kind: {
                          type: "string",
                          enum: [
                            "member",
                            "api_key",
                            "webhook",
                            "schedule",
                            "anonymous",
                            "unknown",
                          ],
                        },
                        total: { type: "integer", minimum: 0 },
                      },
                    },
                  },
                },
              },
            ],
          },
          counts: {
            type: "object",
            required: [
              "members",
              "apiKeys",
              "actorKinds",
              "statuses",
              "modes",
              "sources",
              "errorCodes",
              "recipes",
              "modules",
              "roles",
              "errorPresence",
              "versionPresence",
              "outcomes",
              "lastRunYears",
              "categories",
              "lastRunMonths",
              "stateCategories",
              "lastRunWeekdays",
              "lastRunDays",
              "detailCategories",
              "lastRunHours",
              "firstRunHours",
            ],
            properties: {
              members: {
                type: "object",
                required: ["total", "totalAll"],
                properties: {
                  total: { type: "integer", minimum: 0 },
                  totalAll: { type: "integer", minimum: 0 },
                },
              },
              apiKeys: {
                type: "object",
                required: ["total", "totalAll"],
                properties: {
                  total: { type: "integer", minimum: 0 },
                  totalAll: { type: "integer", minimum: 0 },
                },
              },
              actorKinds: {
                type: "array",
                items: {
                  type: "object",
                  required: ["kind", "count"],
                  properties: {
                    kind: {
                      type: "string",
                      enum: [
                        "member",
                        "api_key",
                        "webhook",
                        "schedule",
                        "anonymous",
                        "unknown",
                      ],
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
                      enum: ["success", "failed"],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              modes: {
                type: "array",
                items: {
                  type: "object",
                  required: ["mode", "count"],
                  properties: {
                    mode: { type: "string", enum: ["demo", "llm"] },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              sources: {
                type: "array",
                items: {
                  type: "object",
                  required: ["source", "count"],
                  properties: {
                    source: {
                      type: "string",
                      enum: ["direct", "webhook", "schedule"],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              errorCodes: {
                type: "array",
                items: {
                  type: "object",
                  required: ["errorCode", "count"],
                  properties: {
                    errorCode: {
                      type: "string",
                      enum: ["TIMEOUT", "CONCURRENCY_LIMIT"],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              recipes: {
                type: "array",
                items: {
                  type: "object",
                  required: ["recipeId", "count"],
                  properties: {
                    recipeId: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              modules: {
                type: "array",
                items: {
                  type: "object",
                  required: ["moduleId", "count"],
                  properties: {
                    moduleId: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              roles: {
                type: "array",
                items: {
                  type: "object",
                  required: ["role", "count"],
                  properties: {
                    role: { type: "string" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              errorPresence: {
                type: "array",
                items: {
                  type: "object",
                  required: ["hasError", "count"],
                  properties: {
                    hasError: { type: "boolean" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              versionPresence: {
                type: "array",
                items: {
                  type: "object",
                  required: ["hasRecipeVersion", "count"],
                  properties: {
                    hasRecipeVersion: { type: "boolean" },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              outcomes: {
                type: "array",
                items: {
                  type: "object",
                  required: ["outcome", "count"],
                  properties: {
                    outcome: {
                      type: "string",
                      enum: ["all-success", "mixed", "all-failed"],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              lastRunYears: {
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
                          "all-success-llm-only",
                          "all-success-mixed-mode",
                          "all-success-demo-only",
                          "mixed-llm-only",
                          "mixed-mixed-mode",
                          "mixed-demo-only",
                          "all-failed-llm-only",
                          "all-failed-mixed-mode",
                          "all-failed-demo-only",
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              lastRunMonths: {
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
                  required: ["stateCategory", "count"],
                  properties: {
                    stateCategory: {
                      type: "string",
                      enum: [
                        "clean-llm-multiple",
                        "clean-llm-single",
                        "clean-demo-multiple",
                        "clean-demo-single",
                        "failed-llm-multiple",
                        "failed-llm-single",
                        "failed-demo-multiple",
                        "failed-demo-single",
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              lastRunWeekdays: {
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
              lastRunDays: {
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
                  required: ["detailCategory", "count"],
                  properties: {
                    detailCategory: {
                      type: "string",
                      enum: [
                        "member-clean-llm-multiple",
                        "member-clean-llm-single",
                        "member-clean-demo-multiple",
                        "member-clean-demo-single",
                        "member-failed-llm-multiple",
                        "member-failed-llm-single",
                        "member-failed-demo-multiple",
                        "member-failed-demo-single",
                        "api-key-clean-llm-multiple",
                        "api-key-clean-llm-single",
                        "api-key-clean-demo-multiple",
                        "api-key-clean-demo-single",
                        "api-key-failed-llm-multiple",
                        "api-key-failed-llm-single",
                        "api-key-failed-demo-multiple",
                        "api-key-failed-demo-single",
                      ],
                    },
                    count: { type: "integer", minimum: 0 },
                  },
                },
              },
              lastRunHours: {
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
              firstRunHours: {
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
            },
          },
        },
      },
      RunRetention: {
        type: "object",
        required: ["maxRuns", "retentionDays", "totalPruned", "lastPrune"],
        properties: {
          maxRuns: {
            type: "integer",
            minimum: 0,
            maximum: 1000,
            description: "Count limit; 0 means unlimited",
          },
          retentionDays: {
            type: "integer",
            minimum: 0,
            maximum: 3650,
            description: "Age limit in days; 0 means no age limit",
          },
          totalPruned: { type: "integer", minimum: 0 },
          lastPrune: {
            type: ["object", "null"],
            required: [
              "at",
              "removed",
              "removedByAge",
              "removedByCount",
              "kept",
            ],
            properties: {
              at: { type: "string", format: "date-time" },
              removed: { type: "integer", minimum: 0 },
              removedByAge: { type: "integer", minimum: 0 },
              removedByCount: { type: "integer", minimum: 0 },
              kept: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      JobRetention: {
        type: "object",
        required: ["maxJobs", "retentionDays", "totalPruned", "lastPrune"],
        properties: {
          maxJobs: {
            type: "integer",
            minimum: 0,
            maximum: 1000,
            description:
              "Finished-job count limit; 0 means unlimited. Queued and running jobs are never pruned",
          },
          retentionDays: {
            type: "integer",
            minimum: 0,
            maximum: 3650,
            description: "Age limit in days; 0 means no age limit",
          },
          totalPruned: { type: "integer", minimum: 0 },
          lastPrune: {
            type: ["object", "null"],
            required: [
              "at",
              "removed",
              "removedByAge",
              "removedByCount",
              "kept",
            ],
            properties: {
              at: { type: "string", format: "date-time" },
              removed: { type: "integer", minimum: 0 },
              removedByAge: { type: "integer", minimum: 0 },
              removedByCount: { type: "integer", minimum: 0 },
              kept: { type: "integer", minimum: 0 },
            },
          },
        },
      },
      RunRequest: {
        type: "object",
        required: ["message"],
        properties: {
          message: { type: "string", minLength: 1 },
          recipe: { $ref: "#/components/schemas/Recipe" },
        },
      },
    },
  },
} as const;
