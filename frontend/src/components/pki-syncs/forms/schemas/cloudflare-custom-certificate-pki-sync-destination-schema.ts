import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";
import { CloudflareBundleMethod } from "@app/hooks/api/pkiSyncs/types/cloudflare-custom-certificate-sync";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

// Only exposes user-configurable options
const CloudflareCustomCertificateSyncOptionsSchema = z.object({
  canRemoveCertificates: z.boolean().default(true),
  bundleMethod: z
    .nativeEnum(CloudflareBundleMethod)
    .nullish()
    .transform((method) => method ?? undefined),
  certificateNameSchema: z
    .string()
    .trim()
    .min(1, "证书名称模板为必填项")
    .refine(
      (val) => {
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
          `^([a-zA-Z0-9_\\-]|${allowedPlaceholdersRegexPart})*$`
        );
        const contentIsValid = allowedContentRegex.test(val);

        const certificateIdIsPresent =
          val.includes("{{certificateId}}") || val.includes("{{shortCertificateId}}");
        return contentIsValid && certificateIdIsPresent;
      },
      {
        message:
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母和数字 (a-z、A-Z、0-9)、短横线 (-) 和下划线 (_)。"
      }
    )
});

export const CloudflareCustomCertificatePkiSyncDestinationSchema = BasePkiSyncSchema(
  CloudflareCustomCertificateSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.CloudflareCustomCertificate),
    destinationConfig: z.object({
      zoneId: z.string().min(1, "Zone ID 为必填项")
    })
  })
);

export const UpdateCloudflareCustomCertificatePkiSyncDestinationSchema =
  CloudflareCustomCertificatePkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.CloudflareCustomCertificate),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
