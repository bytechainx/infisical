import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const RundeckSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.Rundeck),
    destinationConfig: z.object({
      project: z
        .string()
        .trim()
        .min(1, "项目为必填项")
        .refine((val) => val !== "." && val !== ".." && !val.includes("/"), "无效的项目名称"),
      path: z
        .string()
        .trim()
        .min(1, "路径为必填项")
        .startsWith("/", "路径必须以 '/' 开头")
        .refine((val) => val !== "." && val !== "..", "无效的项目路径")
    })
  })
);
