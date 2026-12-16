import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

/** Max length for the user-provided base name (matches backend schema). */
export const OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH = 100;

export const OpenAIServiceAccountRotationSchema = z
  .object({
    type: z.literal(SecretRotation.OpenAIServiceAccount),
    parameters: z.object({
      projectId: z.string().trim().min(1, "项目为必填项"),
      name: z
        .string()
        .trim()
        .min(1, "必须填写服务账户名称")
        .max(
          OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH,
          `服务账户名称不得超过 ${OPENAI_SERVICE_ACCOUNT_NAME_MAX_LENGTH} 个字符`
        )
    }),
    secretsMapping: z.object({
      apiKey: z.string().trim().min(1, "必须填写 API 密钥名称")
    })
  })
  .merge(BaseSecretRotationSchema);
