import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const AzureAppConfigurationSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.AzureAppConfiguration),
    destinationConfig: z.object({
      configurationUrl: z
        .string()
        .trim()
        .min(1, { message: "必须填写 Azure App Configuration URL" })
        .url()
        .refine(
          (val) => val.endsWith(".azconfig.io"),
          "URL 应采用以下格式：https://resource-name-here.azconfig.io"
        ),
      label: z.string().optional()
    })
  })
);
