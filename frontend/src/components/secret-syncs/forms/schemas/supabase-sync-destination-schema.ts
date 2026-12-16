import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const SupabaseSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Supabase),
    destinationConfig: z.object({
      projectId: z.string().max(255).min(1, "项目 ID 为必填项"),
      projectName: z.string().max(255).min(1, "项目名称为必填项")
    })
  })
);
