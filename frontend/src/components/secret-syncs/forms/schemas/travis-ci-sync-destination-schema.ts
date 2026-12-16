import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const TravisCISyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.TravisCI),
    destinationConfig: z.object({
      repositoryId: z.string().min(1, "仓库为必填项"),
      repositorySlug: z.string().min(1, "仓库为必填项"),
      branch: z
        .string()
        .nullish()
        .transform((value) => value || undefined)
    })
  })
);
