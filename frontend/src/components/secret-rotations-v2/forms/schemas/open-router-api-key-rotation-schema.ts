import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";
import { OpenRouterLimitReset } from "@app/hooks/api/secretRotationsV2/types/open-router-api-key-rotation";

/** Max length for OpenRouter API key name (sanity check; OpenRouter docs only require >=1 char). */
const OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH = 100;

export const OpenRouterApiKeyRotationSchema = z
  .object({
    type: z.literal(SecretRotation.OpenRouterApiKey),
    parameters: z.object({
      name: z
        .string()
        .trim()
        .min(1, "必须填写密钥名称")
        .max(
          OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH,
          `键名长度不得超过 ${OPEN_ROUTER_API_KEY_NAME_MAX_LENGTH} 个字符`
        ),
      workspaceId: z.string().trim().optional(),
      limit: z.number().positive().optional().nullable(),
      limitReset: z.nativeEnum(OpenRouterLimitReset).optional().nullable(),
      includeByokInLimit: z.boolean().optional().nullable()
    }),
    secretsMapping: z.object({
      apiKey: z.string().trim().min(1, "必须填写 API 密钥名称")
    })
  })
  .merge(BaseSecretRotationSchema);
