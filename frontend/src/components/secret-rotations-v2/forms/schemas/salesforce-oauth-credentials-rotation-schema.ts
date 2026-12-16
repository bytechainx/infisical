import { z } from "zod";

import { BaseSecretRotationSchema } from "@app/components/secret-rotations-v2/forms/schemas/base-secret-rotation-v2-schema";
import { SecretRotation } from "@app/hooks/api/secretRotationsV2";

export const SalesforceOauthCredentialsRotationSchema = z
  .object({
    type: z.literal(SecretRotation.SalesforceOauthCredentials),
    parameters: z.object({
      appId: z.string().trim().min(1, "应用为必填项"),
      appName: z.string().trim().min(1, "应用为必填项")
    }),
    secretsMapping: z.object({
      consumerKey: z.string().trim().min(1, "Consumer Key 为必填项"),
      consumerSecret: z.string().trim().min(1, "Consumer Secret 为必填项")
    })
  })
  .merge(BaseSecretRotationSchema);
