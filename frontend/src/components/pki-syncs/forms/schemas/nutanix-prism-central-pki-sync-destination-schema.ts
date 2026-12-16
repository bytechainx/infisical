import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const NutanixPrismCentralSyncOptionsSchema = z.object({
  canImportCertificates: z.literal(false).default(false),
  canRemoveCertificates: z.literal(false).default(false),
  // hidden in the UI; overrides the base schema's required field
  certificateNameSchema: z.string().optional()
});

export const NutanixPrismCentralPkiSyncDestinationSchema = BasePkiSyncSchema(
  NutanixPrismCentralSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.NutanixPrismCentral),
    destinationConfig: z.object({
      clusterId: z.string().min(1, "集群为必填项"),
      clusterName: z.string().min(1, "集群为必填项")
    })
  })
);

export const UpdateNutanixPrismCentralPkiSyncDestinationSchema =
  NutanixPrismCentralPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.NutanixPrismCentral),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
