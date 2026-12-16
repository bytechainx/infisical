import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const TeamCitySyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.TeamCity),
    destinationConfig: z.object({
      project: z.string().trim().min(1, "项目为必填项"),
      buildConfig: z.string().trim().optional()
    })
  })
);
