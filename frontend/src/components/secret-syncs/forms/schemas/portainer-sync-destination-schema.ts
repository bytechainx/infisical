import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs";

export const PortainerSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Portainer),
    destinationConfig: z.object({
      environmentId: z
        .number({ invalid_type_error: "环境为必填项" })
        .int()
        .positive("环境为必填项"),
      stackId: z
        .number({ invalid_type_error: "堆栈为必填项" })
        .int()
        .positive("堆栈为必填项")
    })
  })
);
