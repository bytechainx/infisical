import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const LaravelForgeSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.LaravelForge),
    destinationConfig: z.object({
      orgSlug: z.string().trim().min(1, "组织 Slug 为必填项"),
      orgName: z.string().trim().min(1, "组织名称为必填项"),
      serverId: z.string().trim().min(1, "服务器 ID 为必填项"),
      serverName: z.string().trim().min(1, "服务器名称为必填项"),
      siteId: z.string().trim().min(1, "站点 ID 为必填项"),
      siteName: z.string().trim().min(1, "站点名称为必填项")
    })
  })
);
