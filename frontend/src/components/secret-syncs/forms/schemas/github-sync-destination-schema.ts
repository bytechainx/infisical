import { z } from "zod";

import { BaseSecretSyncSchema } from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import {
  GitHubSyncScope,
  GitHubSyncSecretType,
  GitHubSyncVisibility
} from "@app/hooks/api/secretSyncs/types/github-sync";

const SecretTypeSchema = z.nativeEnum(GitHubSyncSecretType).default(GitHubSyncSecretType.Actions);

export const GitHubSyncDestinationSchema = BaseSecretSyncSchema().merge(
  z.object({
    destination: z.literal(SecretSync.GitHub),
    destinationConfig: z
      .discriminatedUnion("scope", [
        z.object({
          scope: z.literal(GitHubSyncScope.Organization),
          secretType: SecretTypeSchema,
          org: z.string().min(1, "组织名称为必填项"),
          visibility: z.nativeEnum(GitHubSyncVisibility),
          selectedRepositoryIds: z
            .number()
            .array()
            .optional()
            .transform((value) => (value?.length ? value : undefined))
        }),
        z.object({
          scope: z.literal(GitHubSyncScope.Repository),
          secretType: SecretTypeSchema,
          owner: z.string().min(1, "仓库所有者名称为必填项"),
          repo: z.string().min(1, "仓库名称为必填项")
        }),
        z.object({
          scope: z.literal(GitHubSyncScope.RepositoryEnvironment),
          secretType: SecretTypeSchema,
          owner: z.string().min(1, "仓库所有者名称为必填项"),
          repo: z.string().min(1, "仓库名称为必填项"),
          env: z.string().min(1, "环境名称为必填项")
        })
      ])
      .superRefine((options, ctx) => {
        if (
          options.scope === GitHubSyncScope.RepositoryEnvironment &&
          options.secretType !== GitHubSyncSecretType.Actions
        ) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Repository Environment scope is only available for Actions secrets",
            path: ["scope"]
          });
        }

        if (options.scope === GitHubSyncScope.Organization) {
          if (
            options.visibility === GitHubSyncVisibility.Selected &&
            !options.selectedRepositoryIds?.length
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Select at least 1 repository",
              path: ["selectedRepositoryIds"]
            });
          }
        }
      })
  })
);
