import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const DatabricksServicePrincipalSecretRotationSchema = z
  .object({
    type: z.literal(SecretRotation.DatabricksServicePrincipalSecret),
    parameters: z.object({
      servicePrincipalId: z.string().trim().min(1, "服务主体 ID 为必填项"),
      servicePrincipalName: z.string().trim().optional(),
      clientId: z.string().trim().min(1, "客户端 ID 为必填项")
    }),
    secretsMapping: z.object({
      clientId: z.string().trim().min(1, "客户端 ID 为必填项"),
      clientSecret: z.string().trim().min(1, "客户端密钥为必填项")
    })
  })
  .merge(BaseSecretRotationSchema);
