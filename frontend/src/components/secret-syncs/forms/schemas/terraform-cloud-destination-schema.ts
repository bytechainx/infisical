import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import {
  TerraformCloudSyncCategory,
  TerraformCloudSyncScope
} from "@app/hooks/api/appConnections/terraform-cloud/types";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";

export const TerraformCloudSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.TerraformCloud),
    destinationConfig: z.discriminatedUnion("scope", [
      z.object({
        scope: z.literal(TerraformCloudSyncScope.VariableSet),
        org: z.string().trim().min(1, "组织为必填项"),
        variableSetId: z.string().trim().min(1, "需要变量集"),
        variableSetName: z.string().trim().min(1, "需要变量集名称"),
        category: z.nativeEnum(TerraformCloudSyncCategory)
      }),
      z.object({
        scope: z.literal(TerraformCloudSyncScope.Workspace),
        org: z.string().trim().min(1, "组织为必填项"),
        workspaceId: z.string().trim().min(1, "工作空间为必填项"),
        workspaceName: z.string().trim().min(1, "必须填写工作空间名称"),
        category: z.nativeEnum(TerraformCloudSyncCategory)
      })
    ])
  })
);
