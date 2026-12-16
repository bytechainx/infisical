import type { FilterBarField, FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";

import type { TUnifiedCertificateAuthority } from "@app/hooks/api/ca/types";
import { EnrollmentType } from "@app/hooks/api/certificateProfiles/types";
import {
  certKeyAlgorithmToNameMap,
  SLH_DSA_KEY_ALGORITHMS
} from "@app/hooks/api/certificates/constants";
import { CertSource, CertStatus } from "@app/hooks/api/certificates/enums";

import type { TListCertificatesDTO } from "../../data/certificates/contract";

const options = (entries: Record<string, string>) =>
  Object.entries(entries).map(([value, label]) => ({ value, label }));

const algorithmOptions = [
  ...options(certKeyAlgorithmToNameMap),
  ...SLH_DSA_KEY_ALGORITHMS.map((algorithm) => ({ value: algorithm, label: algorithm }))
];

export const enrollmentLabel: Record<EnrollmentType, string> = {
  [EnrollmentType.API]: "API",
  [EnrollmentType.EST]: "EST",
  [EnrollmentType.ACME]: "ACME",
  [EnrollmentType.SCEP]: "SCEP",
  [EnrollmentType.MICROSOFT_AUTOENROLLMENT]: "Microsoft Autoenrollment"
};

type InventoryMetadata = NonNullable<TListCertificatesDTO["metadataFilter"]>;

const metadataToText = (metadata: InventoryMetadata) =>
  metadata.map(({ key, value }) => (value ? `${key}=${value}` : key)).join(", ");

const textToMetadata = (text: string): InventoryMetadata =>
  text
    .split(",")
    .map((pair) => {
      const [key, ...rest] = pair.split("=");
      const value = rest.join("=").trim();
      return { key: key.trim(), ...(value ? { value } : {}) };
    })
    .filter(({ key }) => key);

const pairsOf = (metadata: InventoryMetadata) =>
  JSON.stringify(metadata.map(({ key, value }) => [key, value ?? null]));

const parseMetadataPairs = (text: string): InventoryMetadata | undefined => {
  if (!text.startsWith("[")) return undefined;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) return undefined;
    const pairs = parsed.filter(
      (entry): entry is InventoryMetadata[number] =>
        typeof entry?.key === "string" &&
        (entry.value === undefined || typeof entry.value === "string")
    );
    return pairs.length === parsed.length && pairs.length ? pairs : undefined;
  } catch {
    return undefined;
  }
};

// Metadata the "key=value, ..." text can't express (commas, "=" in keys, empty values) stays
// as JSON in the filter so a saved view keeps returning the same certificates.
export const metadataToFilterValue = (metadata: InventoryMetadata) => {
  const text = metadataToText(metadata);
  return pairsOf(textToMetadata(text)) === pairsOf(metadata) ? text : JSON.stringify(metadata);
};

export const filterValueToMetadata = (value: string): InventoryMetadata =>
  parseMetadataPairs(value) ?? textToMetadata(value);

export const metadataField: FilterBarField = {
  key: "metadata",
  label: "元数据",
  type: "text",
  placeholder: "key 或 key=value",
  verb: "is"
};

export const inventoryFields = (
  authorities: TUnifiedCertificateAuthority[],
  profiles: { value: string; label: string }[],
  applications?: Pick<FilterBarField & { type: "multi-select" }, "options" | "onSearch" | "loading">
): FilterBarField[] => [
  {
    key: "status",
    label: "状态",
    type: "multi-select",
    options: [
      { value: CertStatus.ACTIVE, label: "启用" },
      { value: CertStatus.RENEWED, label: "已续订" },
      { value: CertStatus.EXPIRED, label: "已过期" },
      { value: CertStatus.REVOKED, label: "已撤销" },
      { value: CertStatus.DELETED, label: "已删除" }
    ]
  },
  { key: "notAfter", label: "过期日期", type: "date" },
  { key: "notBefore", label: "签发日期", type: "date" },
  {
    key: "enrollmentType",
    label: "注册方式",
    type: "multi-select",
    options: options(enrollmentLabel)
  },
  {
    key: "keyAlgorithm",
    label: "算法",
    type: "multi-select",
    options: algorithmOptions
  },
  {
    key: "excludeKeyAlgorithm",
    label: "已排除的算法",
    type: "multi-select",
    options: algorithmOptions
  },
  {
    key: "keySize",
    label: "密钥长度",
    type: "multi-select",
    options: [
      { value: "256", label: "256 位 (ECDSA)" },
      { value: "384", label: "384 位 (ECDSA)" },
      { value: "521", label: "521 位 (ECDSA)" },
      { value: "2048", label: "2048 位 (RSA)" },
      { value: "3072", label: "3072 位 (RSA)" },
      { value: "4096", label: "4096 位 (RSA)" }
    ]
  },
  {
    key: "source",
    label: "来源",
    type: "multi-select",
    options: [
      { value: CertSource.Issued, label: "已管理" },
      { value: CertSource.Discovered, label: "已发现" },
      { value: CertSource.Imported, label: "已导入" }
    ]
  },
  {
    key: "caId",
    label: "证书颁发机构",
    type: "multi-select",
    options: authorities.map((ca) => ({ value: ca.id, label: ca.name || ca.id }))
  },
  { key: "profileId", label: "配置", type: "multi-select", options: profiles },
  ...(applications
    ? [
        {
          key: "applicationId",
          label: "应用",
          type: "multi-select",
          ...applications
        } satisfies FilterBarField
      ]
    : []),
  metadataField
];

export const filterParams = (filters: FilterBarFilter[]): Partial<TListCertificatesDTO> => {
  const params: Partial<TListCertificatesDTO> = {};
  filters.forEach(({ field, operator, values }) => {
    if (!values.length) return;
    if (field === "notAfter" || field === "notBefore") {
      const date = new Date(values[0]);
      const bound = operator === "after" ? "From" : "To";
      params[`${field}${bound}`] = date;
      return;
    }
    if (field === "status") params.status = values.join(",");
    if (field === "enrollmentType") params.enrollmentTypes = values;
    if (field === "keyAlgorithm") params.keyAlgorithm = values;
    if (field === "excludeKeyAlgorithm") params.excludeKeyAlgorithm = values;
    if (field === "keySize") params.keySizes = values.map(Number);
    if (field === "source") params.source = values;
    if (field === "caId") params.caIds = values;
    if (field === "profileId") params.profileIds = values;
    if (field === "applicationId") params.applicationIds = values;
    if (field === "metadata") params.metadataFilter = filterValueToMetadata(values[0]);
  });
  return params;
};
