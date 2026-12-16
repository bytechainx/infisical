import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const CamundaSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Camunda),
    destinationConfig: z.object({
      scope: z.string().trim().min(1, "需要填写 Camunda 作用域"),
      clusterUUID: z.string().trim().min(1, "需要填写 Camunda 集群 UUID"),
      clusterName: z.string().optional()
    })
  })
);
