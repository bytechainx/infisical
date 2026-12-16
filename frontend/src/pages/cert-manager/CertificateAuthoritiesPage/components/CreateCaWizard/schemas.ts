import { z } from "zod";

import {
  DEFAULT_CRL_VALIDITY_DAYS,
  MAX_DISTRIBUTION_POINT_URL_LENGTH,
  MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS
} from "@app/hooks/api/ca";
import { InternalCaType } from "@app/hooks/api/ca/enums";
import { isKeyAlgorithmSupportedByKeySource } from "@app/hooks/api/ca/keyAlgorithms";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { CertKeySource } from "@app/hooks/api/signers";
import { slugSchema } from "@app/lib/schemas";
import { crlValidityDaysSchema } from "@app/pages/cert-manager/components/CrlValidityDaysField";

const isValidDate = (dateString: string) => !Number.isNaN(new Date(dateString).getTime());

const distributionPointUrlEntrySchema = z.object({
  value: z
    .string()
    .trim()
    .max(MAX_DISTRIBUTION_POINT_URL_LENGTH, "URL 过长")
    .url("必须是有效的 URL")
    .refine((url) => /^https?:\/\//i.test(url), { message: "URL 必须使用 http:// 或 https://" })
});

const distributionPointUrlsSchema = z
  .array(distributionPointUrlEntrySchema)
  .max(
    MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS,
    `最多允许 ${MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS} 个 URL`
  )
  .superRefine((entries, ctx) => {
    const seen = new Set<string>();
    entries.forEach((entry, index) => {
      const normalized = entry.value.trim().replace(/\/+$/, "").toLowerCase();
      if (seen.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "value"],
          message: "Duplicate URL"
        });
      }
      seen.add(normalized);
    });
  });

export const caWizardSchema = z
  .object({
    name: slugSchema({ min: 1, max: 64, field: "Name" }),
    type: z.nativeEnum(InternalCaType).default(InternalCaType.ROOT),
    hasDeleteProtection: z.boolean().default(false),
    organization: z.string().trim().default(""),
    ou: z.string().trim().default(""),
    country: z.string().trim().default(""),
    province: z.string().trim().default(""),
    locality: z.string().trim().default(""),
    commonName: z.string().trim().default(""),
    keySource: z.nativeEnum(CertKeySource).default(CertKeySource.Infisical),
    hsmConnectorId: z.string().uuid().optional().nullable(),
    appConnectionId: z.string().uuid().optional().nullable(),
    region: z.string().optional().nullable(),
    keyAlgorithm: z.nativeEnum(CertKeyAlgorithm).default(CertKeyAlgorithm.ECDSA_P384),
    notAfter: z.string().trim().default(""),
    maxPathLength: z.string().default("-1"),
    isOcspEnabled: z.boolean().default(false),
    disableManagedCrlDistributionPointUrl: z.boolean().default(false),
    crlDistributionPointUrls: distributionPointUrlsSchema.default([]),
    crlValidityDays: crlValidityDaysSchema.default(DEFAULT_CRL_VALIDITY_DAYS)
  })
  .refine(
    (data) =>
      [
        data.commonName,
        data.organization,
        data.ou,
        data.country,
        data.province,
        data.locality
      ].some((field) => field !== ""),
    {
      message: "必须至少设置一个主题字段（通用名称、组织等）。",
      path: ["commonName"]
    }
  )
  .refine((data) => data.type !== InternalCaType.ROOT || isValidDate(data.notAfter), {
    message: "根 CA 需要提供有效的过期日期。",
    path: ["notAfter"]
  })
  .refine((data) => data.keySource !== CertKeySource.Hsm || Boolean(data.hsmConnectorId), {
    message: "选择一个 HSM 连接器。",
    path: ["hsmConnectorId"]
  })
  .refine((data) => data.keySource !== CertKeySource.AwsKms || Boolean(data.appConnectionId), {
    message: "选择一个 AWS 连接。",
    path: ["appConnectionId"]
  })
  .refine((data) => data.keySource !== CertKeySource.AwsKms || Boolean(data.region), {
    message: "选择一个 AWS 区域。",
    path: ["region"]
  })
  .refine((data) => isKeyAlgorithmSupportedByKeySource(data.keySource, data.keyAlgorithm), {
    message: "所选密钥源不支持此算法。",
    path: ["keyAlgorithm"]
  });

export type CaWizardForm = z.infer<typeof caWizardSchema>;
