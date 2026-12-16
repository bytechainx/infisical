import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const AwsElasticLoadBalancerSyncOptionsSchema = z.object({
  canImportCertificates: z.boolean().default(false),
  canRemoveCertificates: z.boolean().default(false),
  preserveArn: z.boolean().default(true),
  includeRootCa: z.boolean().default(false),
  certificateNameSchema: z.string().optional()
});

const AwsElasticLoadBalancerListenerSchema = z.object({
  listenerArn: z.string().min(1, "监听器 ARN 为必填项"),
  port: z.number().int().positive(),
  protocol: z.string().min(1)
});

export const AwsElasticLoadBalancerPkiSyncDestinationSchema = BasePkiSyncSchema(
  AwsElasticLoadBalancerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.AwsElasticLoadBalancer),
    destinationConfig: z.object({
      region: z.string().min(1, "AWS 区域为必填项"),
      loadBalancerArn: z.string().min(1, "负载均衡器为必填项"),
      listeners: z
        .array(AwsElasticLoadBalancerListenerSchema)
        .min(1, "至少需要一个监听器")
    })
  })
);

export const UpdateAwsElasticLoadBalancerPkiSyncDestinationSchema =
  AwsElasticLoadBalancerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.AwsElasticLoadBalancer),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z.string().max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
