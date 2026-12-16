import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const NetScalerSyncOptionsSchema = z.object({
  canRemoveCertificates: z.boolean().default(true),
  includeRootCa: z.boolean().default(false),
  preserveItemOnRenewal: z.boolean().default(true),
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

        // NetScaler caps certkey names at 63 chars. Full UUID placeholders resolve to 32 chars and
        // {{shortCertificateId}} to 22
        const compiledLength = val
          .replace(/\{\{shortCertificateId\}\}/g, "0".repeat(22))
          .replace(/\{\{certificateId\}\}/g, "0".repeat(32))
          .replace(/\{\{profileId\}\}/g, "0".repeat(32))
          .replace(/\{\{applicationId\}\}/g, "0".repeat(32))
          .replace(/\{\{applicationName\}\}/g, "application-name")
          .replace(/\{\{commonName\}\}/g, "common-name").length;
        const lengthIsValid = compiledLength <= 63;

        const certificateIdIsPresent =
          val.includes("{{certificateId}}") || val.includes("{{shortCertificateId}}");
        return contentIsValid && certificateIdIsPresent && lengthIsValid;
      },
      {
        message:
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，且针对 NetScaler 生成后的总长度不得超过 63 个字符（{{certificateId}}、{{profileId}} 和 {{applicationId}} 各按 32 个字符计算；{{shortCertificateId}} 按 22 个字符计算）。还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母和数字 (a-z、A-Z、0-9)、短横线 (-)、下划线 (_) 和点号 (.)。"
      }
    )
});

export const NetScalerPkiSyncDestinationSchema = BasePkiSyncSchema(
  NetScalerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.NetScaler),
    destinationConfig: z.object({
      vserverName: z.string().max(127, "vServer 名称不能超过 127 个字符").optional()
    })
  })
);

export const UpdateNetScalerPkiSyncDestinationSchema =
  NetScalerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.NetScaler),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
