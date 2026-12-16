import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const OCIVaultSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.OCIVault),
    destinationConfig: z.object({
      compartmentOcid: z
        .string()
        .trim()
        .min(1, "必须填写区间 OCID")
        .regex(
          /^ocid1\.(tenancy|compartment)\.oc1\..+$/,
          "无效的 Compartment OCID 格式。必须以 ocid1.tenancy.oc1. 或 ocid1.compartment.oc1. 开头。"
        ),
      vaultOcid: z
        .string()
        .trim()
        .min(1, "需要 Vault OCID")
        .regex(
          /^ocid1\.vault\.oc1\..+$/,
          "无效的 Vault OCID 格式。必须以 ocid1.vault.oc1. 开头。"
        ),
      keyOcid: z
        .string()
        .trim()
        .min(1, "密钥 OCID 为必填项")
        .regex(/^ocid1\.key\.oc1\..+$/, "无效的 Key OCID 格式。必须以 ocid1.key.oc1. 开头。")
    })
  })
);
