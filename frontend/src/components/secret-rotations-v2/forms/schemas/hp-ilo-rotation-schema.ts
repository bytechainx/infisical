import { z } from "zod";

import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { HpIloRotationMethod } from "@app/hooks/api/secretRotationsV2/types/hp-ilo-rotation";

import { BaseSecretRotationSchema } from "./base-secret-rotation-v2-schema";
import { PasswordRequirementsSchema } from "./shared/password-requirements-schema";

export const HpIloRotationSchema = z
  .object({
    type: z.literal(SecretRotation.HpIloLocalAccount),
    parameters: z.object({
      username: z.string().trim().min(1, "用户名为必填项"),
      rotationMethod: z.nativeEnum(HpIloRotationMethod).optional(),
      passwordRequirements: PasswordRequirementsSchema.optional()
    }),
    secretsMapping: z.object({
      username: z.string().min(1, "用户名映射为必填项"),
      password: z.string().min(1, "密码映射为必填项")
    }),
    temporaryParameters: z
      .object({
        password: z.string().optional()
      })
      .optional()
  })
  .merge(BaseSecretRotationSchema);

export type THpIloRotationForm = z.infer<typeof HpIloRotationSchema>;
