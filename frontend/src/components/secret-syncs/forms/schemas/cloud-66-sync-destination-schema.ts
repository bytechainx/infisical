import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const Cloud66SyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Cloud66),
    destinationConfig: z.object({
      stackId: z.string().trim().min(1, "Stack ID 为必填项"),
      stackName: z.string().trim().min(1, "Stack 名称为必填项")
    })
  })
);
