import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const DatadogApiKeyRotationSchema = z
  .object({
    type: z.literal(SecretRotation.DatadogApiKey),
    parameters: z.object({
      name: z.string().trim().min(1, "必须填写密钥名称")
    }),
    secretsMapping: z.object({
      apiKeyId: z.string().trim().min(1, "API 密钥 ID 的密钥名称为必填项"),
      apiKey: z.string().trim().min(1, "必须填写 API 密钥名称")
    })
  })
  .merge(BaseSecretRotationSchema);
