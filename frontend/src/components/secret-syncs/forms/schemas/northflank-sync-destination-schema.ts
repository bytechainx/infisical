import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const NorthflankSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Northflank),
    destinationConfig: z.object({
      projectId: z.string().trim().min(1, "项目 ID 为必填项"),
      projectName: z.string().trim().optional(),
      secretGroupId: z.string().trim().min(1, "密钥组 ID 为必填项"),
      secretGroupName: z.string().trim().optional()
    })
  })
);
