import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const DevinSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Devin),
    destinationConfig: z.object({
      orgId: z
        .string()
        .trim()
        .min(1, "组织 ID 为必填项")
        .startsWith("org-", "组织 ID 必须以 'org-' 开头")
    })
  })
);
