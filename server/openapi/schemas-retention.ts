// 📖 OpenAPI 仕様書（保持ポリシー・実行リクエストのスキーマ）
// API の公開契約の一部。スキーマ追加時は該当する分割先へ足す。

export const retentionSchemas = {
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
};
