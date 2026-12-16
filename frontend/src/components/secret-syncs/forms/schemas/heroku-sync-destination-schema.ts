import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const HerokuSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Heroku),
    destinationConfig: z.object({
      app: z.string().trim().min(1, "应用 ID 为必填项"),
      appName: z.string().trim().min(1, "应用名称为必填项")
    })
  })
);
