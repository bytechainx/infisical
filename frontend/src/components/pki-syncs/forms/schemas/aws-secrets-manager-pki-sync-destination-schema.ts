import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const AwsSecretsManagerFieldMappingsSchema = z.object({
  certificate: z.string().min(1, "必须填写证书字段名称").default("certificate"),
  privateKey: z.string().min(1, "私钥字段名称为必填项").default("private_key"),
  certificateChain: z
    .string()
    .min(1, "必须填写证书链字段名称")
    .default("certificate_chain"),
  caCertificate: z
    .string()
    .min(1, "必须填写 CA 证书字段名称")
    .default("ca_certificate")
});

const AwsSecretsManagerSyncOptionsSchema = z.object({
  canImportCertificates: z.boolean().default(false),
  canRemoveCertificates: z.boolean().default(true),
  includeRootCa: z.boolean().default(false),
  preserveSecretOnRenewal: z.boolean().default(true),
  updateExistingCertificates: z.boolean().default(true),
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
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母和数字 (a-z、A-Z、0-9)、连字符 (-) 和下划线 (_)。"
      }
    ),
  fieldMappings: AwsSecretsManagerFieldMappingsSchema.optional().default({
    certificate: "certificate",
    privateKey: "private_key",
    certificateChain: "certificate_chain",
    caCertificate: "ca_certificate"
  })
});

export const AwsSecretsManagerPkiSyncDestinationSchema = BasePkiSyncSchema(
  AwsSecretsManagerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.AwsSecretsManager),
    destinationConfig: z.object({
      region: z.string().min(1, "AWS 区域为必填项")
    })
  })
);

export const UpdateAwsSecretsManagerPkiSyncDestinationSchema =
  AwsSecretsManagerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.AwsSecretsManager),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
