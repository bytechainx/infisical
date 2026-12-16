import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import {
  SpaceliftConfigType,
  SpaceliftFileMountFormat
} from "@app/hooks/api/secretSyncs/types/spacelift-sync";

export const SpaceliftSyncDestinationSchema = BaseSecretSyncSchema(
  z.object({
    writeOnly: z.boolean().optional().default(false)
  })
).merge(
  z.object({
    destination: z.literal(SecretSync.Spacelift),
    destinationConfig: z
      .object({
        contextId: z.string().trim().min(1, "上下文 ID 为必填项"),
        contextName: z.string().trim().min(1, "上下文名称为必填项"),
        configType: z.nativeEnum(SpaceliftConfigType),
        mountPath: z.string().trim().optional(),
        fileMountFormat: z.nativeEnum(SpaceliftFileMountFormat).optional()
      })
      .superRefine((data, ctx) => {
        if (
          data.configType === SpaceliftConfigType.FileMount &&
          data.fileMountFormat !== SpaceliftFileMountFormat.SecretPerFile &&
          !data.mountPath
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "File path is required",
            path: ["mountPath"]
          });
        }
      })
  })
);
