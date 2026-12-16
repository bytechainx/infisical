import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

export const KEMP_DEFAULT_CA_NAME_SCHEMA = "Infisical-ca-{{fingerprint}}";

const KempLoadMasterSyncOptionsSchema = z.object({
  canRemoveCertificates: z.boolean().default(true),
  includeRootCa: z.boolean().default(false),
  preserveItemOnRenewal: z.boolean().default(true),
  caCertificateNameSchema: z
    .string()
    .trim()
    .default(KEMP_DEFAULT_CA_NAME_SCHEMA)
    .refine(
      (val) => {
        const compiled = val
          .replace(/\{\{fingerprint\}\}/g, "0".repeat(24))
          .replace(/\{\{commonName\}\}/g, "common-name");
        return /^[a-zA-Z0-9_\-.]{1,251}$/.test(compiled);
      },
      {
        message:
          "CA 证书命名模式生成的名称长度必须为 1-251 个字符，且仅包含字母数字、连字符 (-)、下划线 (_) 和英文句点 (.)。可用占位符：{{fingerprint}}（推荐，以确保每个 CA 获得唯一名称）和 {{commonName}}。不含占位符的模式仅能容纳一个 CA 证书。默认为 Infisical-ca-{{fingerprint}}。"
      }
    ),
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
          `^([a-zA-Z0-9_\\-.]|${allowedPlaceholdersRegexPart})*$`
        );
        const contentIsValid = allowedContentRegex.test(val);

        const compiledLength = val
          .replace(/\{\{shortCertificateId\}\}/g, "0".repeat(22))
          .replace(/\{\{certificateId\}\}/g, "0".repeat(32))
          .replace(/\{\{profileId\}\}/g, "0".repeat(32))
          .replace(/\{\{applicationId\}\}/g, "0".repeat(32))
          .replace(/\{\{applicationName\}\}/g, "application-name")
          .replace(/\{\{commonName\}\}/g, "common-name").length;
        const lengthIsValid = compiledLength <= 251;

        const certificateIdIsPresent =
          val.includes("{{certificateId}}") || val.includes("{{shortCertificateId}}");
        return contentIsValid && certificateIdIsPresent && lengthIsValid;
      },
      {
        message:
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，且针对 Kemp LoadMaster 生成后的总长度不得超过 251 个字符（{{certificateId}}、{{profileId}} 和 {{applicationId}} 各按 32 个字符计算；{{shortCertificateId}} 按 22 个字符计算）。还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母和数字 (a-z、A-Z、0-9)、连字符 (-)、下划线 (_) 和点号 (.)。"
      }
    )
});

export const KempLoadMasterPkiSyncDestinationSchema = BasePkiSyncSchema(
  KempLoadMasterSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.KempLoadMaster),
    destinationConfig: z.object({
      virtualServiceId: z
        .string()
        .trim()
        .regex(
          /^[0-9]+$/,
          "虚拟服务 ID 必须为 LoadMaster 上显示的数字虚拟服务索引"
        )
        .max(10, "虚拟服务 ID 不能超过 10 个字符")
        .optional()
    })
  })
);

export const UpdateKempLoadMasterPkiSyncDestinationSchema =
  KempLoadMasterPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.KempLoadMaster),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
