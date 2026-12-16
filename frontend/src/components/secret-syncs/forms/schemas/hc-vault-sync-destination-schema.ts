import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const HCVaultSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.HCVault),
    destinationConfig: z.object({
      mount: z.string().trim().min(1, "需要提供密钥引擎挂载路径"),
      path: z
        .string()
        .trim()
        .min(1, "路径为必填项")
        .transform((val) => val.trim().replace(/^\/+|\/+$/g, "")) // removes leading/trailing slashes
        .refine((val) => /^([a-zA-Z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(val), {
          message:
            "无效的 Vault 路径格式。请使用字母数字、点、连字符、下划线，并在分段之间使用单个斜杠。"
        })
    })
  })
);
