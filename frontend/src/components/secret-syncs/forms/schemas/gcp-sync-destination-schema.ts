import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { GcpSyncScope } from "@app/hooks/api/secretSyncs/types/gcp-sync";

export const GcpSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.GCPSecretManager),
    destinationConfig: z.discriminatedUnion("scope", [
      z.object({
        scope: z.literal(GcpSyncScope.Global),
        projectId: z.string().min(1, "项目 ID 为必填项"),
        locationId: z
          .string()
          .optional()
          .transform((val) => val || undefined),
        userReplicaLocationIds: z.string().array().optional().default([])
      }),
      z.object({
        scope: z.literal(GcpSyncScope.Region),
        projectId: z.string().min(1, "项目 ID 为必填项"),
        locationId: z.string().min(1, "区域为必填项")
      })
    ])
  })
);
