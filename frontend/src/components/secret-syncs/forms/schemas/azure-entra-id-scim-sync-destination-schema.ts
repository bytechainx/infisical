import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const AzureEntraIdScimSyncDestinationSchema = BaseSecretSyncSchema(
  z.object({
    secretKey: z.string().trim().min(1, "密钥为必填项")
  })
).merge(
  z.object({
    destination: z.literal(SecretSync.AzureEntraIdScim),
    destinationConfig: z.object({
      servicePrincipalId: z.string().trim().min(1, "服务主体 ID 为必填项"),
      servicePrincipalDisplayName: z.string().optional()
    })
  })
);
