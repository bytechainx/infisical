import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH = 254;

export const GcpServiceAccountKeyRotationSchema = z
  .object({
    type: z.literal(SecretRotation.GcpServiceAccountKey),
    parameters: z.object({
      serviceAccountEmail: z
        .string()
        .trim()
        .min(1, "服务账户邮箱为必填项")
        .max(GCP_SERVICE_ACCOUNT_EMAIL_MAX_LENGTH)
        .email("服务账户邮箱必须是有效的电子邮箱地址")
    }),
    secretsMapping: z.object({
      serviceAccountKey: z.string().trim().min(1, "必须填写服务账户密钥的名称")
    })
  })
  .merge(BaseSecretRotationSchema);
