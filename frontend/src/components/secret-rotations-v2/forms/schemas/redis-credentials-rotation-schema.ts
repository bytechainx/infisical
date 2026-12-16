import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

import { PasswordRequirementsSchema } from "./shared";

export const RedisCredentialsRotationSchema = z
  .object({
    type: z.literal(SecretRotation.RedisCredentials),
    parameters: z.object({
      passwordRequirements: PasswordRequirementsSchema.optional(),
      permissionScope: z.string().trim().min(1, "权限范围为必填项")
    }),
    secretsMapping: z.object({
      username: z.string().trim().min(1, "用户名为必填项"),
      password: z.string().trim().min(1, "密码为必填项")
    })
  })
  .merge(BaseSecretRotationSchema);
