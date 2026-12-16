import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const AzureKeyVaultSyncDestinationSchema = BaseSecretSyncSchema(
  z.object({
    disableCertificateImport: z.boolean().optional().default(false)
  })
).merge(
  z.object({
    destination: z.literal(SecretSync.AzureKeyVault),
    destinationConfig: z.object({
      vaultBaseUrl: z
        .string()
        .url("无效的 Vault 基础 URL 格式")
        .min(1, "需要 Vault 基础 URL")
    })
  })
);
