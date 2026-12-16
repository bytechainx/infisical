import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const WindmillSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Windmill),
    destinationConfig: z.object({
      workspace: z.string().trim().min(1, "工作空间为必填项"),
      path: z
        .string()
        .trim()
        .min(1, "路径为必填项")
        .regex(
          /^([uf])\/([a-zA-Z0-9_-]+)(\/[a-zA-Z0-9_-]+)*\/$/,
          "无效的路径 - 必须遵循 Windmill 路径格式，例如：\"f/folder/path/\""
        )
    })
  })
);
