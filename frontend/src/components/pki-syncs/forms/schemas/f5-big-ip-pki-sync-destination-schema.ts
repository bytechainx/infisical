import { z } from "zod";

import { PkiSync } from "@app/hooks/api/pkiSyncs";
import { F5BigIpProfileType } from "@app/hooks/api/pkiSyncs/types/f5-big-ip-sync";

import { BasePkiSyncSchema } from "./base-pki-sync-schema";

const F5_BIG_IP_OBJECT_NAME_REGEX = /^[a-zA-Z0-9._-]{1,255}$/;

const F5BigIpSyncOptionsSchema = z.object({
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

        const certificateIdIsPresent =
          val.includes("{{certificateId}}") || val.includes("{{shortCertificateId}}");
        return contentIsValid && certificateIdIsPresent;
      },
      {
        message:
          "证书名称模式必须包含 {{certificateId}} 或 {{shortCertificateId}} 占位符，还可以包含 {{profileId}}、{{applicationId}}、{{applicationName}} 和 {{commonName}} 占位符。除占位符外，仅允许使用字母和数字 (a-z、A-Z、0-9)、短横线 (-)、下划线 (_) 和点号 (.)。"
      }
    )
});

const hasProfileBinding = (profileType: F5BigIpProfileType | undefined) =>
  profileType !== undefined && profileType !== F5BigIpProfileType.None;

const F5BigIpDestinationConfigSchema = z
  .object({
    partition: z
      .string()
      .trim()
      .min(1, "分区不能为空")
      .max(255, "分区不能超过 255 个字符")
      .regex(
        F5_BIG_IP_OBJECT_NAME_REGEX,
        "分区只能包含字母、数字、连字符、下划线和句点"
      )
      .optional(),
    profileType: z.nativeEnum(F5BigIpProfileType).optional(),
    profileName: z
      .union([
        z
          .string()
          .trim()
          .max(255, "配置文件名称不能超过 255 个字符")
          .regex(
            F5_BIG_IP_OBJECT_NAME_REGEX,
            "配置文件名称只能包含字母、数字、连字符、下划线和英文句点"
          ),
        z.literal("")
      ])
      .optional()
      .transform((value) => value || undefined),
    createProfileIfMissing: z.boolean().optional(),
    parentProfile: z
      .union([
        z.string().trim().max(511, "父配置文件不能超过 511 个字符"),
        z.literal("")
      ])
      .optional()
      .transform((value) => value || undefined)
  })
  .transform((value) =>
    hasProfileBinding(value.profileType)
      ? value
      : {
          ...value,
          profileName: undefined,
          createProfileIfMissing: false,
          parentProfile: undefined
        }
  )
  .transform((value) =>
    value.createProfileIfMissing ? value : { ...value, parentProfile: undefined }
  )
  .refine((value) => !hasProfileBinding(value.profileType) || Boolean(value.profileName), {
    message: "选择配置文件类型时，配置文件名称为必填项",
    path: ["profileName"]
  });

export const F5BigIpPkiSyncDestinationSchema = BasePkiSyncSchema(F5BigIpSyncOptionsSchema).merge(
  z.object({
    destination: z.literal(PkiSync.F5BigIp),
    destinationConfig: F5BigIpDestinationConfigSchema
  })
);

export const UpdateF5BigIpPkiSyncDestinationSchema =
  F5BigIpPkiSyncDestinationSchema.partial().merge(
    z.object({
      name: z
        .string()
        .trim()
        .min(1, "名称为必填项")
        .max(255, "名称不能超过 255 个字符"),
      destination: z.literal(PkiSync.F5BigIp),
      connection: z.object({
        id: z.string().uuid("连接 ID 格式无效"),
        name: z
          .string()
          .min(1, "连接名称为必填项")
          .max(255, "连接名称不能超过 255 个字符")
      })
    })
  );
