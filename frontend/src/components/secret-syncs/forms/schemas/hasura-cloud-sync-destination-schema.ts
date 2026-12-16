import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const HasuraCloudSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.HasuraCloud),
    destinationConfig: z.object({
      projectId: z.string().min(1, "项目为必填项"),
      projectName: z.string()
    })
  })
);
