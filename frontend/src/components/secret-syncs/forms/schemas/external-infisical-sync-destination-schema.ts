import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const ExternalInfisicalSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.ExternalInfisical),
    destinationConfig: z.object({
      projectId: z.string().trim().min(1, "项目 ID 为必填项"),
      environment: z.string().trim().min(1, "环境 Slug 为必填项"),
      secretPath: z.string().trim().min(1, "密钥路径为必填项").default("/")
    })
  })
);
