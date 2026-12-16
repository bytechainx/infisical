import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const AzureClientSecretRotationSchema = z
  .object({
    type: z.literal(SecretRotation.AzureClientSecret),
    parameters: z.object({
      objectId: z.string().trim().min(1, "对象 ID 为必填项"),
      appName: z.string().trim().min(1, "应用名称为必填项"),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项")
    }),
    secretsMapping: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项")
    })
  })
  .merge(BaseSecretRotationSchema);
