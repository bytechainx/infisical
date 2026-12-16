import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const CircleCISyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.CircleCI),
    destinationConfig: z.object({
      orgName: z.string().trim().min(1, "组织为必填项"),
      projectName: z.string().trim().min(1, "项目为必填项"),
      projectId: z.string().trim().min(1, "项目 ID 为必填项")
    })
  })
);
