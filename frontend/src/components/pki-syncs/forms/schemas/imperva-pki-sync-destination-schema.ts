import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const ImpervaSyncOptionsSchema = z.object({
  canRemoveCertificates: z.boolean().default(true),
  includeRootCa: z.boolean().default(false),
  // hidden in the UI; Imperva holds one custom certificate per site, so certificates are not named
  certificateNameSchema: z.string().optional()
});

export const ImpervaPkiSyncDestinationSchema = BasePkiSyncSchema(ImpervaSyncOptionsSchema).merge(
  z.object({
    destination: z.literal(PkiSync.Imperva),
    destinationConfig: z.object({
      siteId: z
        .string()
        .trim()
        .min(1, "必须填写网站")
        .regex(/^[0-9]+$/, "Website ID 必须为数字格式的 Imperva 网站 ID")
        .max(20, "Website ID 不能超过 20 个字符"),
      siteName: z.string().trim().max(512).optional()
    })
  })
);

export const UpdateImpervaPkiSyncDestinationSchema =
  ImpervaPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.Imperva),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
