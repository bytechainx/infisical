import { z } from "zod";

import { PemCertificateExtension, PkiSync, PkiSyncExportFormat } from "@app/hooks/api/pkiSyncs";

import {
  BasePkiSyncSchema,
  HostCommandSchema,
  PkiSyncConnectionSchema,
  PkiSyncTargetHostSchema,
  PkiSyncTargetPortSchema
} from "./base-pki-sync-schema";

const HOST_KEY_LINE = /(^|\s)(ssh-|ecdsa-)\S+\s+[A-Za-z0-9+/]+={0,2}/;

const compileNameSchema = (val: string) =>
  val
    .replace(/\{\{shortCertificateId\}\}/g, "0".repeat(22))
    .replace(/\{\{certificateId\}\}/g, "0".repeat(32))
    .replace(/\{\{profileId\}\}/g, "0".repeat(32))
    .replace(/\{\{applicationId\}\}/g, "0".repeat(32))
    .replace(/\{\{applicationName\}\}/g, "application-name")
    .replace(/\{\{commonName\}\}/g, "common-name");

const LinuxServerSyncOptionsSchema = z.object({
  exportFormat: z.nativeEnum(PkiSyncExportFormat).default(PkiSyncExportFormat.Pem),
  pemCertificateExtension: z
    .nativeEnum(PemCertificateExtension)
    .default(PemCertificateExtension.Pem),
  combineCertificateChain: z.boolean().default(false),
  keystoreAlias: z.string().optional(),
  includeTruststore: z.boolean().optional(),
  includePrivateKey: z.boolean().default(true),
  fileMode: z
    .string()
    .trim()
    .refine((m) => !m || /^0?[0-7]{3}$/.test(m), {
      message: "文件权限模式必须为 3 位八进制值（例如 644）"
    })
    .transform((v) => v || undefined)
    .optional(),
  privateKeyFileMode: z
    .string()
    .trim()
    .refine((m) => !m || /^0?[0-7]{3}$/.test(m), {
      message: "私钥文件权限模式必须为 3 位八进制数（例如 600）"
    })
    .transform((v) => v || undefined)
    .optional(),
  owner: z
    .string()
    .trim()
    .max(32)
    .refine((v) => !v || /^[a-z_][a-z0-9_-]*\$?$/i.test(v), {
      message: "所有者必须是有效的 Linux 用户名"
    })
    .transform((v) => v || undefined)
    .optional(),
  group: z
    .string()
    .trim()
    .max(32)
    .refine((v) => !v || /^[a-z_][a-z0-9_-]*\$?$/i.test(v), {
      message: "用户组必须是有效的 Linux 组名"
    })
    .transform((v) => v || undefined)
    .optional(),
  healthCheckCommand: HostCommandSchema,
  postSyncCommand: HostCommandSchema,
  certificateNameSchema: z
    .string()
    .trim()
    .min(1, "证书名称模板为必填项")
    .refine(
      (val) => {
        const compiled = compileNameSchema(val);
        return /^[a-zA-Z0-9._-]{1,200}$/.test(compiled);
      },
      {
        message:
          "证书名称模式解析后必须为 1-200 个字符的单个文件名，且仅可使用字母、数字、点号 (.)、短横线 (-) 和下划线 (_)。可用占位符：{{certificateId}}、{{shortCertificateId}}、{{profileId}}、{{applicationId}}、{{applicationName}}、{{commonName}}。不包含占位符的模式只能关联一张证书。"
      }
    )
});

const DestinationPathSchema = z
  .string()
  .trim()
  .min(1, "必须填写目标路径")
  .max(4096, "目标路径过长")
  .refine((p) => p.startsWith("/"), { message: "目标路径必须为绝对路径（以 / 开头）" })
  .refine((p) => !/(^|\/)\.\.(\/|$)/.test(p), {
    message: "目标路径不能包含 '..'"
  });

export const LinuxServerPkiSyncDestinationSchema = BasePkiSyncSchema(
  LinuxServerSyncOptionsSchema
).merge(
  z.object({
    destination: z.literal(PkiSync.LinuxServer),
    destinationConfig: z.object({
      destinationPath: DestinationPathSchema,
      host: PkiSyncTargetHostSchema,
      port: PkiSyncTargetPortSchema,
      sshHostKeys: z
        .string()
        .trim()
        .max(8192)
        .optional()
        .refine((value) => !value || HOST_KEY_LINE.test(value), {
          message:
            "粘贴 'ssh-keyscan <host>' 的输出，例如：ssh-rsa AAAAB3NzaC1yc2E..."
        })
    }),
    credentials: z
      .object({
        exportPassword: z.string().optional()
      })
      .optional()
  })
);

export const UpdateLinuxServerPkiSyncDestinationSchema =
  LinuxServerPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.LinuxServer),
      connection: PkiSyncConnectionSchema
    })
  );
