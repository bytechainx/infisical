import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { CloudflareWorkersVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-workers-sync";

export const CloudflareWorkersSyncDestinationSchema = BaseSecretSyncSchema(
  z.object({
    syncNonSecretBindings: z.boolean().optional().default(false)
  })
).merge(
  z.object({
    destination: z.literal(SecretSync.CloudflareWorkers),
    destinationConfig: z.object({
      scriptId: z
        .string()
        .trim()
        .min(1, "脚本 ID 为必填项")
        .max(64)
        .regex(/^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/, "无效的脚本 ID 格式"),
      variableType: z.nativeEnum(CloudflareWorkersVariableType).optional(),
      previewName: z.string().trim().min(1, "预览名称为必填项").max(255).optional()
    })
  })
);
