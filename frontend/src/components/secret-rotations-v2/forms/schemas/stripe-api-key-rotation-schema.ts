import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const StripeApiKeyRotationSchema = z
  .object({
    type: z.literal(SecretRotation.StripeApiKey),
    parameters: z.object({
      permissions: z.string().trim().array().min(1, "请至少授予一项权限"),
      // A cleared field would otherwise send "", which the API rejects, instead of the default name.
      keyName: z
        .string()
        .trim()
        .max(80, "密钥名称不能超过 80 个字符")
        .optional()
        .transform((keyName) => keyName || undefined)
    }),
    secretsMapping: z.object({
      apiKey: z.string().trim().min(1, "必须填写 API 密钥名称")
    })
  })
  .merge(BaseSecretRotationSchema);
