import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const OvhSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.OVH),
    destinationConfig: z.object({
      path: z
        .string()
        .trim()
        .min(1, "路径为必填项")
        .transform((val) => val.trim().replace(/^\/+|\/+$/g, ""))
        .refine((val) => /^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(val), {
          message:
            "无效的 OVHcloud KMS 路径格式。请使用字母数字、点、连字符、下划线，并在分段之间使用单个斜杠。"
        })
    })
  })
);
