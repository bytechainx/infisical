import { z } from "zod";

import { GcpCertificateManagerScope, PkiSync } from "@app/hooks/api/pkiSyncs";
import { GCP_CERTIFICATE_MANAGER_GLOBAL_LOCATION } from "@app/hooks/api/pkiSyncs/types/gcp-certificate-manager-sync";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const GCP_CERTIFICATE_NAME_ALLOWED_CONTENT =
  /^([a-z0-9-]|\{\{certificateId\}\}|\{\{shortCertificateId\}\}|\{\{profileId\}\}|\{\{applicationId\}\}|\{\{applicationName\}\}|\{\{commonName\}\})*$/;

const compileTestName = (schema: string) =>
  schema
    .replace(/\{\{shortCertificateId\}\}/g, "0".repeat(22))
    .replace(/\{\{(certificateId|profileId|applicationId)\}\}/g, "0".repeat(32))
    .replace(/\{\{applicationName\}\}/g, "application-name")
    .replace(/\{\{commonName\}\}/g, "common-name");

const GCP_RESERVED_LABEL_KEYS = ["managed-by", "infisical-certificate-id"];

const GCP_NAME_LEADING_LETTER = /^[a-z]/;

const GCP_MAX_NAME_LENGTH = 63;

const GcpLabelSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1, "标签键为必填项")
    .max(63)
    .regex(
      /^[a-z][a-z0-9_-]{0,62}$/,
      "标签键必须以小写字母开头，且只能包含小写字母、数字、连字符和下划线"
    )
    .refine((value) => !GCP_RESERVED_LABEL_KEYS.includes(value), {
      message: "此标签键由 Infisical 设置，无法覆盖"
    }),
  value: z
    .string()
    .trim()
    .max(63)
    .regex(
      /^[a-z0-9_-]*$/,
      "标签值只能包含小写字母、数字、连字符和下划线"
    )
});

const GcpCertificateManagerSyncOptionsSchema = z.object({
  canImportCertificates: z.literal(false).default(false),
  preserveItemOnRenewal: z.boolean().default(true),
  labels: GcpLabelSchema.array()
    .max(62, "At most 62 labels can be set")
    .optional()
    .superRefine((labels, ctx) => {
      if (!labels) return;
      const seen = new Set<string>();
      labels.forEach((label, index) => {
        if (seen.has(label.key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: [index, "key"],
            message: `Duplicate label key "${label.key}"`
          });
        }
        seen.add(label.key);
      });
    }),
  certificateNameSchema: z
    .string()
    .trim()
    .min(1, "证书名称模板为必填项")
    .refine(
      (value) => value.includes("{{certificateId}}") || value.includes("{{shortCertificateId}}"),
      {
        message:
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，以确保每张证书都获得唯一名称"
      }
    )
    .refine((value) => GCP_CERTIFICATE_NAME_ALLOWED_CONTENT.test(value), {
      message:
        "证书名称模式只能包含小写字母、数字、连字符和占位符。GCP Certificate Manager 不允许资源 ID 中包含大写字母、下划线或点号"
    })
    .refine((value) => GCP_NAME_LEADING_LETTER.test(value), {
      message:
        "证书名称模式必须以小写字母开头，因为 GCP Certificate Manager 要求资源 ID 以字母开头，而占位符可能解析为数字。请为模式添加前缀，例如 \"infisical-{{certificateId}}\""
    })
    .refine((value) => compileTestName(value).length <= GCP_MAX_NAME_LENGTH, {
      message: `对于 GCP Certificate Manager，证书名称架构编译后最多只能包含 ${GCP_MAX_NAME_LENGTH} 个字符`
    })
});

const GcpCertificateManagerDestinationConfigSchema = z
  .object({
    gcpProjectId: z
      .string()
      .trim()
      .min(1, "必须提供 GCP 项目")
      .max(30)
      .regex(
        /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/,
        "GCP 项目 ID 必须为 6-30 个字符，且仅包含小写字母、数字和连字符"
      ),
    location: z.string().trim().min(1, "位置为必填项"),
    scope: z.nativeEnum(GcpCertificateManagerScope).default(GcpCertificateManagerScope.Default),
    certificateMapBinding: z
      .object({
        certificateMap: z
          .string()
          .trim()
          .min(1, "证书映射为必填项")
          .max(63)
          .regex(
            /^[a-z0-9-]{1,63}$/,
            "证书映射名称只能包含小写字母、数字和连字符"
          ),
        hostname: z
          .string()
          .trim()
          .max(253)
          .optional()
          .transform((value) => value || undefined)
          .refine(
            (value) =>
              value === undefined ||
              /^(\*\.)?([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/.test(value),
            "主机名必须是完全限定域名或通配符表达式，例如 \"*.example.com\""
          )
      })
      .optional()
  })
  .superRefine((config, ctx) => {
    if (config.certificateMapBinding && config.scope !== GcpCertificateManagerScope.Default) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["certificateMapBinding"],
        message:
          "Certificate map binding requires the Default scope. A certificate map entry can only reference a Default-scope certificate."
      });
    }

    if (config.location === GCP_CERTIFICATE_MANAGER_GLOBAL_LOCATION) return;

    if (config.scope === GcpCertificateManagerScope.AllRegions) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["scope"],
        message: `The ALL_REGIONS scope is only available for global certificates, but this sync targets "${config.location}".`
      });
    }

    if (config.certificateMapBinding) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["certificateMapBinding"],
        message:
          "Certificate map binding is only available for global certificates. Regional Application Load Balancers attach certificates directly to the target HTTPS proxy."
      });
    }
  });

export const GcpCertificateManagerPkiSyncDestinationSchema = BasePkiSyncSchema(
  GcpCertificateManagerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.GcpCertificateManager),
    destinationConfig: GcpCertificateManagerDestinationConfigSchema
  })
);

export const UpdateGcpCertificateManagerPkiSyncDestinationSchema =
  GcpCertificateManagerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.GcpCertificateManager),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
