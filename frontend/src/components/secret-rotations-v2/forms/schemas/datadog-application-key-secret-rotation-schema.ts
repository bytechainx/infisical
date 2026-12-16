import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const DatadogApplicationKeySecretRotationSchema = z
  .object({
    type: z.literal(SecretRotation.DatadogApplicationKeySecret),
    parameters: z.object({
      serviceAccountId: z.string().trim().min(1, "服务账户为必填项")
    }),
    secretsMapping: z.object({
      applicationKeyId: z.string().trim().min(1, "必须填写 Application Key ID 密钥名称"),
      applicationKey: z.string().trim().min(1, "必须填写 Application Key 密钥名称")
    })
  })
  .merge(BaseSecretRotationSchema);
