import { AnyZodObject, z } from "zod";

import { AppConnection } from "@app/hooks/api/appConnections/enums";

export const HOST_COMMAND_MAX_LENGTH = 8192;

export const MAX_FILTER_CERTIFICATE_ORDERS = 10_000;

const KEYSTORE_ALIAS_CHARACTERS =
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-";

export const KEYSTORE_PASSWORD_REQUIRED_MESSAGE =
  "A password is required for PKCS#12 and JKS exports";

export const ExportPasswordSchema = z
  .string()
  .min(1)
  .max(1024, "导出密码最多不能超过 1024 个字符")
  .refine((password) => password.trim().length > 0, {
    message: "导出密码不能为空"
  });

export const KeystoreAliasSchema = z
  .string()
  .trim()
  .max(128, "密钥库别名最多包含 128 个字符")
  .refine((v) => [...v].every((c) => KEYSTORE_ALIAS_CHARACTERS.includes(c)), {
    message:
      "密钥库别名只能包含字母、数字、点 (.)、短横线 (-) 和下划线 (_)"
  })
  .transform((v) => v || undefined)
  .optional();

export const HostCommandSchema = z
  .string()
  .trim()
  .max(HOST_COMMAND_MAX_LENGTH, `命令长度不能超过 ${HOST_COMMAND_MAX_LENGTH} 个字符`)
  .nullish()
  .transform((command) => command || null);

export const PkiSyncConnectionSchema = z.object({
  id: z.string().uuid("连接 ID 格式无效"),
  name: z.string().max(255, "连接名称不能超过 255 个字符"),
  app: z.nativeEnum(AppConnection).optional()
});

export const PkiSyncTargetPortSchema = z.coerce
  .number()
  .int()
  .min(1, "端口必须在 1 到 65535 之间")
  .max(65535, "端口必须在 1 到 65535 之间")
  .optional();

export const PkiSyncTargetHostSchema = z
  .string()
  .trim()
  .max(253, "目标主机过长")
  .refine(
    (value) =>
      !value ||
      /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(
        value
      ),
    {
      message:
        "目标主机必须是主机名或 IP 地址（例如 server01.corp.example.com 或 10.0.0.5）"
    }
  )
  .transform((value) => value || undefined)
  .optional();

export const WindowsIdentitySchema = ({
  requiredMessage,
  invalidMessage
}: {
  requiredMessage: string;
  invalidMessage: string;
}) =>
  z
    .string()
    .trim()
    .min(1, requiredMessage)
    .max(256)
    .refine((v) => /^[A-Za-z0-9 ._@$\\-]+$/.test(v), { message: invalidMessage });

export const BasePkiSyncSchema = <T extends AnyZodObject | undefined = undefined>(
  additionalSyncOptions?: T
) => {
  const baseSyncOptionsSchema = z.object({
    canImportCertificates: z.boolean().default(false),
    canRemoveCertificates: z.boolean().default(false),
    includeRootCa: z.boolean().default(false),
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
            .map((p) => p.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")) // Escape regex special characters
            .join("|");

          const allowedContentRegex = new RegExp(
            `^([a-zA-Z0-9_\\-/]|${allowedPlaceholdersRegexPart})*$`
          );
          const contentIsValid = allowedContentRegex.test(val);

          const certificateIdIsPresent =
            val.includes("{{certificateId}}") || val.includes("{{shortCertificateId}}");
          return contentIsValid && certificateIdIsPresent;
        },
        {
          message:
            "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，也可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母数字字符（a-z、A-Z、0-9）、短横线（-）、下划线（_）和斜杠（/）。"
        }
      )
  });

  const syncOptionsSchema = additionalSyncOptions
    ? baseSyncOptionsSchema.merge(additionalSyncOptions)
    : (baseSyncOptionsSchema as T extends AnyZodObject
        ? z.ZodObject<z.objectUtil.MergeShapes<typeof baseSyncOptionsSchema.shape, T["shape"]>>
        : typeof baseSyncOptionsSchema);

  return z.object({
    name: z
      .string()
      .trim()
      .min(1, "名称为必填项")
      .max(256, "名称必须少于 256 个字符"),
    description: z.string().optional(),
    isAutoSyncEnabled: z.boolean().default(true),
    subscriberId: z.string().nullable().optional(),
    filters: z
      .object({
        profileIds: z
          .array(z.string().uuid())
          .max(20, "筛选条件最多可使用 20 个配置文件")
          .optional(),
        certificateOrderIds: z
          .string()
          .uuid()
          .array()
          .max(
            MAX_FILTER_CERTIFICATE_ORDERS,
            `筛选器最多只能指定 ${MAX_FILTER_CERTIFICATE_ORDERS} 个证书订单`
          )
          .optional(),
        metadata: z
          .array(
            z.object({
              key: z.string().trim().min(1, "输入元数据键或移除该键值对").max(255),
              value: z.string().trim().max(1020).optional()
            })
          )
          .max(20, "筛选条件最多可使用 20 组元数据")
          .optional()
      })
      .nullish(),
    connection: PkiSyncConnectionSchema,
    syncOptions: syncOptionsSchema
  });
};

const compileWindowsCertificateName = (val: string) =>
  val
    .replace(/\{\{shortCertificateId\}\}/g, "0".repeat(22))
    .replace(/\{\{certificateId\}\}/g, "0".repeat(32))
    .replace(/\{\{profileId\}\}/g, "0".repeat(32))
    .replace(/\{\{applicationId\}\}/g, "0".repeat(32))
    .replace(/\{\{applicationName\}\}/g, "application-name")
    .replace(/\{\{commonName\}\}/g, "common-name");

export const buildWindowsCertificateNameSchema = (message: string) =>
  z
    .string()
    .trim()
    .min(1, "证书名称模板为必填项")
    .refine((val) => /^[a-zA-Z0-9._-]{1,200}$/.test(compileWindowsCertificateName(val)), {
      message
    });
