import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const SnowflakeUserKeyPairRotationSchema = z
  .object({
    type: z.literal(SecretRotation.SnowflakeUserKeyPair),
    parameters: z.object({
      username: z.string().trim().min(1, "用户为必填项"),
      modulusLength: z.union([z.literal(2048), z.literal(4096)])
    }),
    secretsMapping: z.object({
      privateKey: z.string().trim().min(1, "需要私钥"),
      publicKey: z.string().trim().min(1, "公钥为必填项")
    })
  })
  .merge(BaseSecretRotationSchema);
