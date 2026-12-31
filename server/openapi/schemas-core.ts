// 📖 OpenAPI 仕様書（マーケットプレイス・認証・招待・API キー・レシピ・トリガー・スケジュール・バックアップのスキーマ）
// API の公開契約の一部。スキーマ追加時は該当する分割先へ足す。

export const coreSchemas = {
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
      "fullCategories",
      "savedMinutes",
      "completeCategories",
      "savedSeconds",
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
      fullCategories: {
        type: "array",
        items: { type: "object" },
      },
      savedMinutes: { type: "array", items: { type: "object" } },
      completeCategories: {
        type: "array",
        items: { type: "object" },
      },
      savedSeconds: { type: "array", items: { type: "object" } },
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
};
