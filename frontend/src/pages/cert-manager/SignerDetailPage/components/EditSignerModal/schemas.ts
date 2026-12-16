import { z } from "zod";

import {
  CertKeySource,
  HSM_SUPPORTED_KEY_ALGORITHMS,
  SignerKeyAlgorithm
} from "@app/hooks/api/signers";
import { slugSchema } from "@app/lib/schemas";

import {
  ExternalOrderMode,
  isUsingExistingCertificate
} from "../../../components/DigiCertExistingOrderField";

export const basicsSchema = z.object({
  name: slugSchema({ min: 1, max: 64, field: "Name" }),
  description: z.string().trim().max(256).optional().or(z.literal(""))
});
export type BasicsForm = z.infer<typeof basicsSchema>;

export type TCurrentSignerKey = {
  keyAlgorithm: SignerKeyAlgorithm;
  keySource: CertKeySource;
  hsmConnectorId: string | null;
  caId: string;
};

export const isSameKeyLocation = (
  data: { keySource: CertKeySource; hsmConnectorId?: string | null; caId: string },
  currentKey: TCurrentSignerKey
) =>
  data.keySource === currentKey.keySource &&
  (data.hsmConnectorId ?? null) === currentKey.hsmConnectorId &&
  data.caId === currentKey.caId;

export const createCertificateSchema = (currentKey: TCurrentSignerKey) =>
  z
    .object({
      caId: z.string().uuid("必须选择证书颁发机构"),
      certificateRenewBeforeDays: z
        .preprocess(
          (v) => {
            if (v === "" || v === null || v === undefined) return null;
            const n = typeof v === "number" ? v : Number(v);
            return Number.isNaN(n) ? v : n;
          },
          z.union([
            z
              .number()
              .int("必须为整天数")
              .min(1, "必须至少为 1 天")
              .max(30, "最多为 30 天"),
            z.null()
          ])
        )
        .default(null),
      commonName: z.string().trim().min(1, "通用名称为必填项").max(256).optional(),
      certificateTtlDays: z.coerce.number().int().min(1).max(3650).optional(),
      currentCertificateTtlDays: z.number().nullable().optional(),
      keySource: z.nativeEnum(CertKeySource).default(CertKeySource.Infisical),
      keyAlgorithm: z.nativeEnum(SignerKeyAlgorithm).default(SignerKeyAlgorithm.RSA_2048),
      hsmConnectorId: z.string().uuid().optional().nullable(),
      externalOrderId: z.string().nullable().optional().default(null),
      externalOrderMode: z.nativeEnum(ExternalOrderMode).default(ExternalOrderMode.Reissue),
      hsmKeyLabel: z.string().trim().max(128).optional().default(""),
      hsmKeyId: z.string().trim().max(256).optional().default(""),
      hsmKeyIdRequired: z.boolean().optional().default(false),
      hsmKeyUnresolved: z.boolean().optional().default(false),
      // AD CS only: the certificate template this signer requests when issuing.
      adcsTemplate: z.string().trim().optional().default("")
    })
    .refine(
      (data) => {
        if (data.certificateRenewBeforeDays == null || isUsingExistingCertificate(data))
          return true;
        const effectiveTtlDays = data.externalOrderId
          ? data.currentCertificateTtlDays
          : data.certificateTtlDays;
        return effectiveTtlDays == null || data.certificateRenewBeforeDays < effectiveTtlDays;
      },
      {
        message: "提前续期天数必须小于证书有效期（天）。",
        path: ["certificateRenewBeforeDays"]
      }
    )
    .refine((data) => data.keySource !== CertKeySource.Hsm || Boolean(data.hsmConnectorId), {
      message: "选择一个 HSM 连接器。",
      path: ["hsmConnectorId"]
    })
    .refine((data) => !isUsingExistingCertificate(data) || Boolean(data.hsmKeyLabel), {
      message: "输入证书私钥在 HSM 上的标签。",
      path: ["hsmKeyLabel"]
    })
    .refine(
      (data) =>
        !isUsingExistingCertificate(data) || !data.hsmKeyIdRequired || Boolean(data.hsmKeyId),
      { message: "选择要使用的密钥。", path: ["hsmKeyId"] }
    )
    .refine((data) => !isUsingExistingCertificate(data) || !data.hsmKeyUnresolved, {
      message: "等待密钥查找完成，或输入 HSM 上私钥的标签。",
      path: ["hsmKeyLabel"]
    })
    .refine(
      (data) =>
        data.keySource !== CertKeySource.Hsm ||
        isUsingExistingCertificate(data) ||
        (isSameKeyLocation(data, currentKey) && data.keyAlgorithm === currentKey.keyAlgorithm) ||
        HSM_SUPPORTED_KEY_ALGORITHMS.includes(data.keyAlgorithm),
      {
        message:
          "HSM 托管密钥不支持此算法。请选择 RSA-2048、RSA-4096、ECDSA P-256 或 ECDSA P-384。",
        path: ["keyAlgorithm"]
      }
    );
export type CertificateForm = z.infer<ReturnType<typeof createCertificateSchema>>;
