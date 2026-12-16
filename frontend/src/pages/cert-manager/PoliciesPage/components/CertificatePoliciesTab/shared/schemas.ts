import { z } from "zod";

import {
  CertDurationUnit,
  CertExtendedKeyUsageType,
  CertExtensionCriticality,
  CertExtensionInclude,
  CertKeyUsageType,
  CertPolicyState,
  CertSanInclude,
  CertSubjectAlternativeNameType,
  CertSubjectAttributeInclude,
  CertSubjectAttributeType,
  POLICY_PRESET_IDS
} from "@app/helpers/certificateConstants";

export const uiAttributeSchema = z.object({
  type: z.nativeEnum(CertSubjectAttributeType),
  include: z.nativeEnum(CertSubjectAttributeInclude),
  value: z.array(z.string().min(1, "值不能为空"))
});

export const uiSanSchema = z.object({
  type: z.nativeEnum(CertSubjectAlternativeNameType),
  include: z.nativeEnum(CertSanInclude),
  value: z.array(z.string().min(1, "值不能为空"))
});

export const uiKeyUsagesSchema = z.object({
  requiredUsages: z.array(z.nativeEnum(CertKeyUsageType)),
  optionalUsages: z.array(z.nativeEnum(CertKeyUsageType))
});

export const uiExtendedKeyUsagesSchema = z.object({
  requiredUsages: z.array(z.nativeEnum(CertExtendedKeyUsageType)),
  optionalUsages: z.array(z.nativeEnum(CertExtendedKeyUsageType))
});

export const uiValiditySchema = z.object({
  maxDuration: z.object({
    value: z.number().min(1, "时长必须至少为 1"),
    unit: z.nativeEnum(CertDurationUnit)
  })
});

export const uiSignatureAlgorithmSchema = z.object({
  allowedAlgorithms: z.array(z.string().min(1, "算法不能为空"))
});

export const uiKeyAlgorithmSchema = z.object({
  allowedKeyTypes: z.array(z.string().min(1, "密钥类型不能为空"))
});

export const uiBasicConstraintsSchema = z.object({
  isCA: z.nativeEnum(CertPolicyState).default(CertPolicyState.DENIED),
  maxPathLength: z
    .number()
    .min(-1, "路径长度必须大于或等于 -1（无限制）")
    .nullable()
    .optional()
});

export const uiPresetSchema = z
  .enum([
    POLICY_PRESET_IDS.CUSTOM,
    POLICY_PRESET_IDS.TLS_SERVER,
    POLICY_PRESET_IDS.TLS_CLIENT,
    POLICY_PRESET_IDS.CODE_SIGNING,
    POLICY_PRESET_IDS.DEVICE,
    POLICY_PRESET_IDS.USER,
    POLICY_PRESET_IDS.EMAIL_PROTECTION,
    POLICY_PRESET_IDS.DUAL_PURPOSE_SERVER,
    POLICY_PRESET_IDS.INTERMEDIATE_CA
  ])
  .default(POLICY_PRESET_IDS.CUSTOM);

export const uiCustomExtensionSchema = z.object({
  oid: z.string().trim(),
  label: z.string().trim().max(64).optional(),
  critical: z.union([z.literal(""), z.nativeEnum(CertExtensionCriticality)]).optional(),
  include: z.nativeEnum(CertExtensionInclude),
  value: z.string().trim()
});

export const policySchema = z.object({
  preset: uiPresetSchema,
  name: z
    .string()
    .trim()
    .min(1, "策略名称为必填项")
    .max(255, "策略名称必须少于 255 个字符")
    .regex(
      /^[a-zA-Z0-9-_]+$/,
      "策略名称只能包含字母、数字、连字符和下划线"
    ),
  description: z
    .string()
    .trim()
    .max(255, "描述必须少于 255 个字符")
    .optional(),
  basicConstraints: uiBasicConstraintsSchema.optional(),
  allowWildcardCertificates: z.boolean(),
  attributes: z.array(uiAttributeSchema).optional(),
  subjectAlternativeNames: z.array(uiSanSchema).optional(),
  keyUsages: uiKeyUsagesSchema.optional(),
  extendedKeyUsages: uiExtendedKeyUsagesSchema.optional(),
  validity: uiValiditySchema.optional(),
  signatureAlgorithm: uiSignatureAlgorithmSchema.optional(),
  keyAlgorithm: uiKeyAlgorithmSchema.optional(),
  customExtensions: z.array(uiCustomExtensionSchema).optional()
});

export type PolicyFormData = z.infer<typeof policySchema>;
