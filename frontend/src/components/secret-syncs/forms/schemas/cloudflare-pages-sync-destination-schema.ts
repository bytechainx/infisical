import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { CloudflarePagesVariableType } from "@app/hooks/api/secretSyncs/types/cloudflare-pages-sync";

export const CloudflarePagesSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.CloudflarePages),
    destinationConfig: z.object({
      projectName: z.string().trim().min(1, "项目名称为必填项"),
      environment: z.string().trim().min(1, "环境为必填项"),
      variableType: z.nativeEnum(CloudflarePagesVariableType).optional()
    })
  })
);
