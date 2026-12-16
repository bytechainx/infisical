import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const DatabricksSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Databricks),
    destinationConfig: z.object({
      scope: z.string().trim().min(1, "必须填写 Databricks Scope")
    })
  })
);
