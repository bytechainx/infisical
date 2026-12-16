import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const AwsCertificateManagerSyncOptionsSchema = z.object({
  canImportCertificates: z.boolean().default(false),
  canRemoveCertificates: z.boolean().default(false),
  includeRootCa: z.boolean().default(false),
  preserveArn: z.boolean().default(true),
  certificateNameSchema: z
    .string()
    .trim()
    .min(1, "证书名称模板为必填项")
    .refine(
      (val) => {
        // For AWS Certificate Manager, {{certificateId}} or {{shortCertificateId}} is always required
        if (!val.includes("{{certificateId}}") && !val.includes("{{shortCertificateId}}")) {
          return false;
        }

        const allowedOptionalPlaceholders = [
          "{{profileId}}",
          "{{applicationId}}",
          "{{applicationName}}",
          "{{commonName}}"
        ];
        const allowedPlaceholdersRegexPart = [
          "{{certificateId}}",
          "{{shortCertificateId}}",
          ...allowedOptionalPlaceholders
        ]
          .map((p) => p.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&"))
          .join("|");

        const allowedContentRegex = new RegExp(
          `^([a-zA-Z0-9_\\-/]|${allowedPlaceholdersRegexPart})*$`
        );

        return allowedContentRegex.test(val);
      },
      {
        message:
          "针对 AWS Certificate Manager，证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。"
      }
    )
});

export const AwsCertificateManagerPkiSyncDestinationSchema = BasePkiSyncSchema(
  AwsCertificateManagerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.AwsCertificateManager),
    destinationConfig: z.object({
      region: z.string().min(1, "AWS 区域为必填项")
    })
  })
);

export const UpdateAwsCertificateManagerPkiSyncDestinationSchema =
  AwsCertificateManagerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.AwsCertificateManager),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z.string().max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
