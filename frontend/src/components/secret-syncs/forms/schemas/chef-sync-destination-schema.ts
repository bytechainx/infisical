import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const ChefSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Chef),
    destinationConfig: z.object({
      dataBagName: z.string().trim().min(1, "必须填写 Data Bag"),
      dataBagItemName: z.string().trim().min(1, "必须填写 Data Bag Item"),
      shouldEncryptSecrets: z.boolean().optional()
    })
  })
);
