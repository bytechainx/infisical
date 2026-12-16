import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const RailwaySyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Railway),
    destinationConfig: z.object({
      projectId: z.string().min(1, "项目 ID 为必填项"),
      projectName: z.string(),
      environmentName: z.string(),
      environmentId: z.string().min(1, "环境为必填项"),
      serviceId: z.string().optional(),
      serviceName: z.string().optional()
    })
  })
);
