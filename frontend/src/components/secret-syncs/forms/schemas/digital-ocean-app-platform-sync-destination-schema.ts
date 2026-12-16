import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const DigitalOceanAppPlatformSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.DigitalOceanAppPlatform),
    destinationConfig: z.object({
      appId: z
        .string()
        .min(1, "应用 ID 为必填项")
        .max(255, "应用 ID 必须少于 255 个字符"),
      appName: z
        .string()
        .min(1, "账户名称为必填项")
        .max(255, "应用名称必须少于 255 个字符")
    })
  })
);
