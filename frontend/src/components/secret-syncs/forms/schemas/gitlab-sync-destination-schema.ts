import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { GitLabSyncScope } from "@app/hooks/api/secretSyncs/types/gitlab-sync";

export const GitlabSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.GitLab),
    destinationConfig: z.discriminatedUnion("scope", [
      z.object({
        scope: z.literal(GitLabSyncScope.Project),
        projectId: z.string().trim().min(1, "项目 ID 为必填项"),
        projectName: z.string().trim().min(1, "项目名称为必填项"),
        targetEnvironment: z.string().optional(),
        shouldProtectSecrets: z.boolean().optional().default(false),
        shouldMaskSecrets: z.boolean().optional().default(false),
        shouldHideSecrets: z.boolean().optional().default(false)
      }),
      z.object({
        scope: z.literal(GitLabSyncScope.Group),
        targetEnvironment: z.string().optional(),
        groupId: z.string().trim().min(1, "用户组 ID 为必填项"),
        groupName: z.string().trim().min(1, "用户组名称为必填项"),
        shouldProtectSecrets: z.boolean().optional().default(false),
        shouldMaskSecrets: z.boolean().optional().default(false),
        shouldHideSecrets: z.boolean().optional().default(false)
      })
    ])
  })
);
