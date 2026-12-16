import { z } from "zod";

import {
  BaseSecretSyncSchema,
  refinePreserveFolderStructure
} from "@app/components/secret-syncs/forms/schemas/base-secret-sync-schema";
import { SecretSync } from "@app/hooks/api/secretSyncs/enums";
import { AwsSecretsManagerSyncMappingBehavior } from "@app/hooks/api/secretSyncs/types/aws-secrets-manager-sync";

const AwsSecretsManagerSyncBaseSchema = BaseSecretSyncSchema(
  z.object({
    keyId: z
      .string()
      .max(256, "KMS 密钥不能超过 256 个字符")
      .regex(/^[a-zA-Z0-9:/_-]+$/, "KMS 密钥只能包含字母、数字以及 : / _ -")
      .optional(),
    tags: z
      .object({
        key: z
          .string()
          .regex(
            /^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u,
            "键只能包含 Unicode 字母、数字、空格以及以下任意字符：_.:/=+@-"
          )
          .min(1, "密钥为必填项")
          .max(128, "标签键不能超过 128 个字符"),
        value: z
          .string()
          .regex(
            /^([\p{L}\p{Z}\p{N}_.:/=+\-@]*)$/u,
            "值只能包含 Unicode 字母、数字、空格及以下任意字符：_.:/=+@-"
          )
          .max(256, "标签值不能超过 256 个字符")
      })
      .array()
      .max(50)
      .optional(),
    syncSecretMetadataAsTags: z.boolean().optional(),
    preserveFolderStructure: z.boolean().optional()
  })
);

export const AwsSecretsManagerSyncDestinationSchema = AwsSecretsManagerSyncBaseSchema.merge(
  z.object({
    destination: z.literal(SecretSync.AWSSecretsManager),
    syncOptions: AwsSecretsManagerSyncBaseSchema.shape.syncOptions.superRefine(
      refinePreserveFolderStructure
    ),
    destinationConfig: z
      .discriminatedUnion("mappingBehavior", [
        z.object({
          mappingBehavior: z.literal(AwsSecretsManagerSyncMappingBehavior.OneToOne)
        }),
        z.object({
          mappingBehavior: z.literal(AwsSecretsManagerSyncMappingBehavior.ManyToOne),
          secretName: z
            .string()
            .regex(
              /^[a-zA-Z0-9/_+=.@-]+$/,
              "密钥名称只能包含字母数字字符以及 /_+=.@-"
            )
            .min(1, "密钥名称为必填项")
            .max(256, "密钥名称不能超过 256 个字符")
        })
      ])
      .and(
        z.object({
          region: z.string().min(1, "区域为必填项")
        })
      )
  })
);
