import { type ChangeEvent, useId, useState } from "react";
import { TilePicker } from "@infisical/cipher/patterns/tile-picker";
import { Alert } from "@infisical/cipher/ui/alert";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Heading, SmallText } from "@infisical/cipher/ui/text";
import slugify from "@sindresorhus/slugify";
import { z } from "zod";

import { ExternalCertificateAuthoritiesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { isValidEmail } from "@app/helpers/email";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  ACME_DNS_PROVIDER_APP_CONNECTION_MAP,
  ACME_DNS_PROVIDER_NAME_MAP,
  GCP_CAS_CA_POOL_NAME_FORMAT,
  GCP_CAS_CA_POOL_NAME_PLACEHOLDER,
  GCP_CAS_CA_POOL_NAME_REGEX,
  GCP_CAS_TIER_NAME_MAP
} from "@app/hooks/api/ca/constants";
import {
  AcmeDnsProvider,
  CaStatus,
  CaType,
  GcpCasTier,
  GoDaddyProductType
} from "@app/hooks/api/ca/enums";
import {
  DigiCertCaPurpose,
  type TCreateCertificateAuthorityDTO,
  type TExternalCaDnsZone,
  type TUnifiedCertificateAuthority,
  type TUpdateCertificateAuthorityDTO
} from "@app/hooks/api/ca/types";
import { slugSchema } from "@app/lib/schemas";

import { failed, saved } from "../../access/toast";
import { ProviderIcon } from "../../components/provider-icon";
import { ProviderLabel, providerMedia } from "../../components/provider-label";
import { RegionCombobox } from "../../components/region-combobox";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license/useUpgradeGate";
import { ConnectionField } from "./install/forms";
import { CA_DOCS } from "./scope";

const UNCHANGED_CREDENTIAL = "__INFISICAL_UNCHANGED__";

const replacementOf = (event: ChangeEvent<HTMLInputElement>) => {
  const { inputType, data } = event.nativeEvent as InputEvent;
  return inputType?.startsWith("delete") ? "" : (data ?? "");
};

const REQUIRED_EAB_DIRECTORIES = [
  "https://acme.digicert.com/v2/acme/directory",
  "https://acme.zerossl.com/v2/DV90",
  "https://acme.ssl.com/sslcom-dv-rsa",
  "https://acme.ssl.com/sslcom-dv-ecc",
  "https://dv.acme-v02.api.pki.goog/directory",
  "https://acme.sectigo.com/v2/OV",
  "https://acme.sectigo.com/v2/EV",
  "https://acme.cisco.com/ACMEv2/directory"
];

type ExternalCaType = Exclude<CaType, CaType.INTERNAL>;

const PROVIDERS: {
  type: ExternalCaType;
  name: string;
  description: string;
  image?: string;
  keywords: string[];
}[] = [
  {
    type: CaType.ACME,
    name: "ACME",
    description: "任何 ACME 目录，例如 Let's Encrypt 或 ZeroSSL。",
    keywords: ["acme", "lets encrypt", "zerossl"]
  },
  {
    type: CaType.ADCS,
    name: "Microsoft ADCS",
    description: "通过网关访问 Active Directory 证书服务。",
    image: "Windows.png",
    keywords: ["microsoft", "windows", "adcs"]
  },
  {
    type: CaType.AZURE_AD_CS,
    name: "Azure ADCS (Web Enrollment)",
    description: "通过 HTTPS 进行的 ADCS Web 注册。",
    image: "Microsoft Azure.png",
    keywords: ["azure", "microsoft", "adcs"]
  },
  {
    type: CaType.AWS_PCA,
    name: "AWS Private CA",
    description: "AWS 私有证书颁发机构。",
    image: "Amazon Web Services.png",
    keywords: ["aws", "pca", "private ca"]
  },
  {
    type: CaType.AWS_ACM_PUBLIC_CA,
    name: "AWS ACM Public CA",
    description: "通过 AWS Certificate Manager 提供的受公共信任证书。",
    image: "Amazon Web Services.png",
    keywords: ["aws", "acm", "public ca"]
  },
  {
    type: CaType.GCP_CAS,
    name: "Google Cloud CA Service",
    description: "Google Cloud Certificate Authority Service 中的 CA 池。",
    image: "Google Cloud Platform.png",
    keywords: ["gcp", "cas", "google"]
  },
  {
    type: CaType.DIGICERT,
    name: "DigiCert CertCentral",
    description: "通过 CertCentral API 提交的订单。",
    image: "DigiCert.png",
    keywords: ["digicert", "certcentral"]
  },
  {
    type: CaType.VENAFI_TPP,
    name: "Venafi TPP",
    description: "Venafi Trust Protection Platform。",
    image: "Venafi.png",
    keywords: ["venafi", "tpp"]
  },
  {
    type: CaType.GODADDY,
    name: "GoDaddy",
    description: "域名验证（DV）SSL 订单。",
    image: "GoDaddy.png",
    keywords: ["godaddy"]
  },
  {
    type: CaType.ZEROSSL,
    name: "ZeroSSL",
    description: "通过 ZeroSSL API 下达域名验证（DV）SSL 订单。",
    image: "ZeroSSL.png",
    keywords: ["zerossl"]
  }
];

export const PROVIDER_CONNECTION: Record<Exclude<ExternalCaType, CaType.ACME>, AppConnection> = {
  [CaType.ADCS]: AppConnection.ADCS,
  [CaType.AZURE_AD_CS]: AppConnection.AzureADCS,
  [CaType.AWS_PCA]: AppConnection.AWS,
  [CaType.AWS_ACM_PUBLIC_CA]: AppConnection.AWS,
  [CaType.GCP_CAS]: AppConnection.GCP,
  [CaType.DIGICERT]: AppConnection.DigiCert,
  [CaType.VENAFI_TPP]: AppConnection.VenafiTpp,
  [CaType.GODADDY]: AppConnection.GoDaddy,
  [CaType.ZEROSSL]: AppConnection.ZeroSSL
};

const CONNECTION_DESCRIPTIONS: Partial<Record<ExternalCaType, string>> = {
  [CaType.ADCS]: "Holds the Windows domain credentials and Gateway used to reach the AD CS server.",
  [CaType.AWS_PCA]: "Used to communicate with AWS Private Certificate Authority.",
  [CaType.AWS_ACM_PUBLIC_CA]: "Used to issue, export, renew and revoke certificates through ACM.",
  [CaType.GCP_CAS]: "Provides GCP credentials for Google Cloud Certificate Authority Service.",
  [CaType.DIGICERT]: "Provides the CertCentral API key used to place orders.",
  [CaType.VENAFI_TPP]: "Holds the credentials for your Venafi Trust Protection Platform instance.",
  [CaType.GODADDY]: "Provides the API key and secret used to place certificate orders.",
  [CaType.ZEROSSL]: "Provides the API access key used to place certificate orders."
};

const CONNECTION_LABELS: Partial<Record<ExternalCaType, string>> = {
  [CaType.AWS_PCA]: "AWS connection",
  [CaType.AWS_ACM_PUBLIC_CA]: "AWS connection",
  [CaType.GCP_CAS]: "GCP connection"
};

const CONTACT_FIELDS = [
  { key: "firstName", label: "名", placeholder: "John", max: 128 },
  { key: "lastName", label: "姓", placeholder: "Doe", max: 128 },
  { key: "email", label: "邮箱", placeholder: "john.doe@example.com", max: 255 },
  { key: "jobTitle", label: "职位", placeholder: "安全工程师", max: 64 },
  { key: "telephone", label: "电话", placeholder: "+15551234567", max: 32 }
] as const;

type ContactKey = (typeof CONTACT_FIELDS)[number]["key"];

const ZEROSSL_MAX_DNS_ZONES = 20;

const DNS_PROVIDERS = Object.values(AcmeDnsProvider).sort((a, b) =>
  ACME_DNS_PROVIDER_NAME_MAP[a].localeCompare(ACME_DNS_PROVIDER_NAME_MAP[b])
);

type DraftDnsZone = {
  key: string;
  provider: AcmeDnsProvider;
  appConnectionId: string;
  hostedZoneId: string;
  gcpProjectId: string;
};

type TDnsZoneInput = {
  provider: AcmeDnsProvider;
  appConnectionId: string;
  hostedZoneId: string;
};

const areSameDnsZones = (savedZones: TDnsZoneInput[], submittedZones: TDnsZoneInput[]) =>
  savedZones.length === submittedZones.length &&
  savedZones.every(
    (zone, index) =>
      zone.provider === submittedZones[index].provider &&
      zone.appConnectionId === submittedZones[index].appConnectionId &&
      zone.hostedZoneId === submittedZones[index].hostedZoneId
  );

const blank = (type: ExternalCaType) => ({
  type,
  name: "",
  status: CaStatus.ACTIVE,
  connectionId: "",
  dnsProvider: AcmeDnsProvider.ROUTE53,
  hostedZoneId: "",
  gcpProjectId: "",
  directoryUrl: "",
  accountEmail: "",
  eabKid: "",
  eabHmacKey: "",
  dnsResolver: "",
  caName: "",
  certificateAuthorityArn: "",
  region: "",
  caPoolName: "",
  gcpCasTier: undefined as GcpCasTier | undefined,
  dnsConnectionId: "",
  organizationId: "",
  productNameId: "",
  purpose: DigiCertCaPurpose.Ssl,
  contact: { firstName: "", lastName: "", email: "", jobTitle: "", telephone: "" } as Record<
    ContactKey,
    string
  >,
  policyDN: "",
  productType: GoDaddyProductType.DV_SSL,
  dnsZones: [] as DraftDnsZone[]
});

type Draft = ReturnType<typeof blank>;
type Errors = Partial<Record<string, string>>;

const fromCa = (ca: TUnifiedCertificateAuthority): Draft | undefined => {
  if (ca.type === CaType.INTERNAL) return undefined;
  const base = { ...blank(ca.type), name: ca.name, status: ca.status };
  switch (ca.type) {
    case CaType.ACME:
      return {
        ...base,
        connectionId: ca.configuration.dnsAppConnectionId,
        dnsProvider: ca.configuration.dnsProviderConfig.provider,
        hostedZoneId: ca.configuration.dnsProviderConfig.hostedZoneId,
        gcpProjectId: ca.configuration.dnsProviderConfig.hostedZoneId.split("/")[1] ?? "",
        directoryUrl: ca.configuration.directoryUrl,
        accountEmail: ca.configuration.accountEmail,
        eabKid: ca.configuration.eabKid ?? "",
        eabHmacKey: UNCHANGED_CREDENTIAL,
        dnsResolver: ca.configuration.dnsResolver ?? ""
      };
    case CaType.AZURE_AD_CS:
      return { ...base, connectionId: ca.configuration.azureAdcsConnectionId };
    case CaType.ADCS:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        caName: ca.configuration.caName ?? ""
      };
    case CaType.AWS_PCA:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        certificateAuthorityArn: ca.configuration.certificateAuthorityArn,
        region: ca.configuration.region
      };
    case CaType.GCP_CAS:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        caPoolName: ca.configuration.caPoolName,
        gcpCasTier: ca.configuration.tier
      };
    case CaType.DIGICERT:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        organizationId: String(ca.configuration.organizationId),
        productNameId: ca.configuration.productNameId,
        purpose: ca.configuration.purpose ?? DigiCertCaPurpose.Ssl,
        contact: { ...base.contact, ...ca.configuration.verifiedContact }
      };
    case CaType.AWS_ACM_PUBLIC_CA:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        dnsConnectionId: ca.configuration.dnsAppConnectionId ?? "",
        hostedZoneId: ca.configuration.hostedZoneId ?? "",
        region: ca.configuration.region
      };
    case CaType.VENAFI_TPP:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        policyDN: ca.configuration.policyDN
      };
    case CaType.GODADDY:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        productType: ca.configuration.productType
      };
    case CaType.ZEROSSL:
      return {
        ...base,
        connectionId: ca.configuration.appConnectionId,
        dnsZones: (ca.configuration.dnsZones ?? []).map((zone, index) => ({
          key: `${zone.provider}-${zone.hostedZoneId}-${index}`,
          provider: zone.provider,
          appConnectionId: zone.appConnectionId,
          hostedZoneId: zone.hostedZoneId,
          gcpProjectId:
            zone.provider === AcmeDnsProvider.GcpCloudDns
              ? (zone.hostedZoneId.split("/")[1] ?? "")
              : ""
        }))
      };
    default:
      return undefined;
  }
};

const trimmedOrUndefined = (value: string) => value.trim() || undefined;

const toConfiguration = (
  draft: Draft,
  csRequiresContact: boolean,
  savedZeroSslDnsZones?: TExternalCaDnsZone[]
) => {
  switch (draft.type) {
    case CaType.ACME:
      return {
        dnsProviderConfig: { provider: draft.dnsProvider, hostedZoneId: draft.hostedZoneId.trim() },
        directoryUrl: draft.directoryUrl.trim(),
        accountEmail: draft.accountEmail.trim(),
        dnsAppConnectionId: draft.connectionId,
        eabKid: draft.eabKid,
        eabHmacKey: draft.eabHmacKey,
        dnsResolver: draft.dnsResolver || undefined
      };
    case CaType.AZURE_AD_CS:
      return { azureAdcsConnectionId: draft.connectionId };
    case CaType.ADCS:
      return {
        appConnectionId: draft.connectionId,
        ...(draft.caName.trim() && { caName: draft.caName.trim() })
      };
    case CaType.AWS_PCA:
      return {
        appConnectionId: draft.connectionId,
        certificateAuthorityArn: draft.certificateAuthorityArn.trim(),
        region: draft.region
      };
    case CaType.GCP_CAS:
      return { appConnectionId: draft.connectionId, caPoolName: draft.caPoolName.trim() };
    case CaType.DIGICERT:
      return {
        appConnectionId: draft.connectionId,
        organizationId: Number(draft.organizationId),
        productNameId: draft.productNameId,
        purpose: draft.purpose,
        ...(draft.purpose === DigiCertCaPurpose.CodeSigning &&
          csRequiresContact && {
            verifiedContact: Object.fromEntries(
              CONTACT_FIELDS.map(({ key }) => [key, trimmedOrUndefined(draft.contact[key])])
            )
          })
      };
    case CaType.AWS_ACM_PUBLIC_CA:
      return {
        appConnectionId: draft.connectionId,
        dnsAppConnectionId: draft.dnsConnectionId,
        hostedZoneId: draft.hostedZoneId.trim(),
        region: draft.region
      };
    case CaType.VENAFI_TPP:
      return { appConnectionId: draft.connectionId, policyDN: draft.policyDN.trim() };
    case CaType.ZEROSSL: {
      const submittedDnsZones = draft.dnsZones.map((zone) => ({
        provider: zone.provider,
        appConnectionId: zone.appConnectionId,
        hostedZoneId: zone.hostedZoneId.trim()
      }));
      return {
        appConnectionId: draft.connectionId,
        ...(!(savedZeroSslDnsZones && areSameDnsZones(savedZeroSslDnsZones, submittedDnsZones))
          ? { dnsZones: submittedDnsZones }
          : {})
      };
    }
    default:
      return { appConnectionId: draft.connectionId, productType: draft.productType };
  }
};

const issue = (schema: z.ZodTypeAny, value: unknown) => {
  const result = schema.safeParse(value);
  return result.success ? undefined : result.error.issues[0]?.message;
};

const required = (value: string, message: string) => (value.trim() ? undefined : message);

const validate = (draft: Draft, editing: boolean, csRequiresContact: boolean): Errors => {
  const errors: Errors = {
    name: editing ? undefined : issue(slugSchema({ field: "Name" }), draft.name)
  };
  switch (draft.type) {
    case CaType.ACME:
      return {
        ...errors,
        connectionId: required(draft.connectionId, "Pick a DNS connection"),
        gcpProjectId:
          draft.dnsProvider === AcmeDnsProvider.GcpCloudDns
            ? required(draft.gcpProjectId, "Pick a GCP project")
            : undefined,
        hostedZoneId:
          draft.dnsProvider === AcmeDnsProvider.Rfc2136
            ? undefined
            : required(draft.hostedZoneId, "Enter the hosted zone"),
        directoryUrl:
          required(draft.directoryUrl, "Enter the directory URL") ??
          issue(z.string().url("必须是有效的 URL"), draft.directoryUrl.trim()),
        accountEmail:
          required(draft.accountEmail, "Enter the account email") ??
          (isValidEmail(draft.accountEmail.trim()) ? undefined : "Must be a valid email address"),
        eabKid:
          REQUIRED_EAB_DIRECTORIES.includes(draft.directoryUrl) && !draft.eabKid.trim()
            ? "This directory requires an EAB key identifier"
            : undefined,
        dnsResolver: draft.dnsResolver
          ? issue(z.string().ip({ message: "必须是有效的 IP 地址" }), draft.dnsResolver)
          : undefined
      };
    case CaType.AWS_PCA:
      return {
        ...errors,
        connectionId: required(draft.connectionId, "Pick an AWS connection"),
        certificateAuthorityArn: required(draft.certificateAuthorityArn, "Enter the CA ARN"),
        region: required(draft.region, "Pick a region")
      };
    case CaType.GCP_CAS:
      return {
        ...errors,
        connectionId: required(draft.connectionId, "Pick a GCP connection"),
        caPoolName:
          required(draft.caPoolName, "Enter the CA pool name") ??
          (GCP_CAS_CA_POOL_NAME_REGEX.test(draft.caPoolName.trim())
            ? undefined
            : `Enter the full resource name: ${GCP_CAS_CA_POOL_NAME_FORMAT}`)
      };
    case CaType.AWS_ACM_PUBLIC_CA:
      return {
        ...errors,
        connectionId: required(draft.connectionId, "Pick an AWS connection"),
        dnsConnectionId: required(draft.dnsConnectionId, "Pick a Route 53 connection"),
        hostedZoneId: required(draft.hostedZoneId, "Enter the hosted zone ID"),
        region: required(draft.region, "Pick a region")
      };
    case CaType.DIGICERT: {
      const contactErrors =
        draft.purpose === DigiCertCaPurpose.CodeSigning && csRequiresContact
          ? Object.fromEntries(
              CONTACT_FIELDS.map(({ key, label, max }) => {
                const value = draft.contact[key].trim();
                if (!value) return [`contact.${key}`, `${label} is required for code signing CAs`];
                if (value.length > max) return [`contact.${key}`, `Up to ${max} characters`];
                if (key === "email" && !isValidEmail(value))
                  return [`contact.${key}`, "Email must be valid"];
                return [`contact.${key}`, undefined];
              })
            )
          : {};
      return {
        ...errors,
        ...contactErrors,
        connectionId: required(draft.connectionId, "Pick a DigiCert connection"),
        organizationId: required(draft.organizationId, "Pick an organization"),
        productNameId: required(draft.productNameId, "Pick a product")
      };
    }
    case CaType.VENAFI_TPP:
      return {
        ...errors,
        connectionId: required(draft.connectionId, "Pick a Venafi TPP connection"),
        policyDN: required(draft.policyDN, "Enter the policy DN")
      };
    case CaType.ZEROSSL: {
      const zoneErrors: Errors = {};
      draft.dnsZones.forEach((zone, index) => {
        const zoneId = zone.hostedZoneId.trim();
        if (!zone.appConnectionId.trim()) {
          zoneErrors[`dnsZones.${index}.appConnectionId`] = "Pick a DNS connection";
        }
        if (zone.provider === AcmeDnsProvider.GcpCloudDns && !zone.gcpProjectId.trim()) {
          zoneErrors[`dnsZones.${index}.gcpProjectId`] = "Pick a GCP project";
        }
        if (!zoneId) {
          zoneErrors[`dnsZones.${index}.hostedZoneId`] =
            zone.provider === AcmeDnsProvider.ROUTE53
              ? "Enter the hosted zone ID"
              : "Select or enter a zone";
        } else {
          const firstIndex = draft.dnsZones.findIndex(
            (other) => other.provider === zone.provider && other.hostedZoneId.trim() === zoneId
          );
          if (firstIndex !== index) {
            zoneErrors[`dnsZones.${index}.hostedZoneId`] =
              "This zone is already linked. Link each zone once.";
          }
        }
      });
      return {
        ...errors,
        ...zoneErrors,
        connectionId: required(draft.connectionId, "Pick a ZeroSSL connection")
      };
    }
    default:
      return { ...errors, connectionId: required(draft.connectionId, "Pick a connection") };
  }
};

const suggestName = (draft: Draft) => {
  const typeName = PROVIDERS.find((entry) => entry.type === draft.type)?.name ?? "";
  let issuer = "";
  if (draft.type === CaType.ACME) {
    try {
      const { hostname } = new URL(draft.directoryUrl);
      if (/[a-z]/i.test(hostname) && !hostname.includes(":")) {
        const labels = hostname.split(".");
        if (labels.length > 1) labels.pop();
        if (labels.length > 1 && /^(ac|co|com|edu|gov|net|org)$/.test(labels[labels.length - 1]))
          labels.pop();
        issuer = labels[labels.length - 1];
      }
    } catch {
      issuer = "";
    }
  }
  if (draft.type === CaType.ADCS) issuer = draft.caName;
  if (draft.type === CaType.VENAFI_TPP)
    issuer = draft.policyDN.split("\\").filter(Boolean).pop() ?? "";
  return slugify(`${typeName} ${issuer}`, { lowercase: true, decamelize: false })
    .slice(0, 64)
    .replace(/-+$/, "");
};

type FieldsProps = {
  draft: Draft;
  errors: Errors;
  projectId: string;
  editing: boolean;
  set: <K extends keyof Draft>(key: K, value: Draft[K]) => void;
  patch: (next: Partial<Draft>) => void;
};

const ZoneCombobox = ({
  provider,
  connectionId,
  value,
  error,
  description = "Where Infisical creates the challenge TXT records. It must contain the domains you request certificates for.",
  onChange
}: {
  provider: AcmeDnsProvider;
  connectionId: string;
  value: string;
  error?: string;
  description?: string;
  onChange: (value: string) => void;
}) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const enabledFor = (target: AcmeDnsProvider) => ({
    enabled: provider === target && Boolean(connectionId)
  });
  const cloudflare = adapter.useCloudflareZones(
    connectionId,
    enabledFor(AcmeDnsProvider.Cloudflare)
  );
  const dnsMadeEasy = adapter.useDnsMadeEasyZones(
    connectionId,
    enabledFor(AcmeDnsProvider.DNSMadeEasy)
  );
  const azure = adapter.useAzureDnsZones(connectionId, enabledFor(AcmeDnsProvider.AzureDNS));
  const powerDns = adapter.usePowerDnsZones(connectionId, enabledFor(AcmeDnsProvider.PowerDns));
  const ultraDns = adapter.useUltraDnsZones(connectionId, enabledFor(AcmeDnsProvider.UltraDNS));
  const result = {
    [AcmeDnsProvider.Cloudflare]: cloudflare,
    [AcmeDnsProvider.DNSMadeEasy]: dnsMadeEasy,
    [AcmeDnsProvider.AzureDNS]: azure,
    [AcmeDnsProvider.PowerDns]: powerDns,
    [AcmeDnsProvider.UltraDNS]: ultraDns
  }[provider as AcmeDnsProvider.Cloudflare];
  const zones: { id: string; name: string }[] = result?.data ?? [];
  const options = zones.map((zone) => ({ value: zone.id, label: zone.name.replace(/\.$/, "") }));
  if (value && !zones.some((zone) => zone.id === value)) options.push({ value, label: value });
  return (
    <Field label="区域" description={description} error={error} wide>
      <Combobox
        label="区域"
        value={value}
        disabled={!connectionId}
        loading={Boolean(connectionId) && result?.isPending}
        invalid={Boolean(error)}
        placeholder={connectionId ? "选择区域" : "请先选择一个 DNS 连接"}
        emptyText="未找到此连接对应的区域。"
        options={options}
        onValueChange={onChange}
      />
    </Field>
  );
};

const GcpZoneFields = ({
  connectionId,
  projectValue,
  zoneValue,
  errors,
  zoneDescription = "The public Cloud DNS zone where Infisical creates the challenge TXT records.",
  onProjectChange,
  onZoneChange
}: {
  connectionId: string;
  projectValue: string;
  zoneValue: string;
  errors: Errors;
  zoneDescription?: string;
  onProjectChange: (value: string) => void;
  onZoneChange: (value: string) => void;
}) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const projects = adapter.useGcpCloudDnsProjects(connectionId, { enabled: Boolean(connectionId) });
  const zones = adapter.useGcpCloudDnsZones(
    { connectionId, gcpProjectId: projectValue },
    { enabled: Boolean(connectionId) && Boolean(projectValue) }
  );
  const projectOptions = (projects.data ?? []).map((project) => ({
    value: project.id,
    label: project.name === project.id ? project.id : project.name,
    meta: project.name === project.id ? undefined : project.id
  }));
  if (projectValue && !projectOptions.some((option) => option.value === projectValue))
    projectOptions.push({ value: projectValue, label: projectValue, meta: undefined });
  const zoneOptions = (zones.data ?? []).map((zone) => ({
    value: zone.id,
    label: zone.dnsName || zone.name,
    meta: zone.dnsName ? zone.name : undefined
  }));
  if (zoneValue && !zoneOptions.some((option) => option.value === zoneValue))
    zoneOptions.push({
      value: zoneValue,
      label: zoneValue.split("/").pop() ?? zoneValue,
      meta: undefined
    });
  const listFailure = (error: unknown, fallback: string) => (error ? fallback : undefined);
  return (
    <>
      <Field
        label="GCP 项目"
        description="仅列出服务账号可见且已启用 Cloud DNS API 的项目。"
        error={
          listFailure(projects.error, "Could not list GCP projects for this connection.") ??
          errors.gcpProjectId
        }
        wide
      >
        <Combobox
          label="GCP 项目"
          value={projectValue}
          disabled={!connectionId}
          loading={Boolean(connectionId) && projects.isPending}
          placeholder={connectionId ? "选择项目" : "请先选择一个 DNS 连接"}
          emptyText="未找到任何项目。请向服务账户授予 DNS Administrator 和 Service Usage Viewer 角色，并启用 Cloud DNS API。"
          options={projectOptions}
          onValueChange={onProjectChange}
        />
      </Field>
      <Field
        label="区域"
        description={zoneDescription}
        error={
          listFailure(zones.error, "Could not list Cloud DNS zones for this project.") ??
          errors.hostedZoneId
        }
        wide
      >
        <Combobox
          label="区域"
          value={zoneValue}
          disabled={!projectValue}
          loading={Boolean(projectValue) && zones.isPending}
          placeholder={projectValue ? "选择区域" : "请先选择一个项目"}
          emptyText="在此项目中未找到公共托管区域。"
          options={zoneOptions}
          onValueChange={onZoneChange}
        />
      </Field>
    </>
  );
};

const AcmeFields = ({ draft, errors, projectId, editing, set, patch }: FieldsProps) => (
  <>
    <Field label="DNS 提供商" wide>
      <Combobox
        label="DNS 提供商"
        value={draft.dnsProvider}
        disabledReason={editing ? "The DNS provider can't be changed after creation" : undefined}
        options={Object.values(AcmeDnsProvider).map((provider) => ({
          value: provider,
          label: ACME_DNS_PROVIDER_NAME_MAP[provider],
          media: providerMedia("app-connection", ACME_DNS_PROVIDER_APP_CONNECTION_MAP[provider])
        }))}
        onValueChange={(next) =>
          patch({
            dnsProvider: next as AcmeDnsProvider,
            connectionId: "",
            hostedZoneId: "",
            gcpProjectId: ""
          })
        }
      />
    </Field>
    <ConnectionField
      key={draft.dnsProvider}
      app={ACME_DNS_PROVIDER_APP_CONNECTION_MAP[draft.dnsProvider]}
      projectId={projectId}
      label="DNS 连接"
      value={draft.connectionId}
      error={errors.connectionId}
      onChange={(id) => patch({ connectionId: id, hostedZoneId: "", gcpProjectId: "" })}
    />
    {draft.dnsProvider === AcmeDnsProvider.ROUTE53 && (
      <Field label="托管区域 ID" error={errors.hostedZoneId} wide>
        <Input
          value={draft.hostedZoneId}
          mono
          placeholder="Z040441124N1GOOMCQYX1"
          invalid={Boolean(errors.hostedZoneId)}
          onChange={(event) => set("hostedZoneId", event.target.value)}
        />
      </Field>
    )}
    {draft.dnsProvider === AcmeDnsProvider.GcpCloudDns && (
      <GcpZoneFields
        connectionId={draft.connectionId}
        projectValue={draft.gcpProjectId}
        zoneValue={draft.hostedZoneId}
        errors={errors}
        onProjectChange={(value) => patch({ gcpProjectId: value, hostedZoneId: "" })}
        onZoneChange={(value) => set("hostedZoneId", value)}
      />
    )}
    {draft.dnsProvider === AcmeDnsProvider.Rfc2136 && (
      <Field
        label="区域"
        optional
        description="留空将从 DNS 服务器自动检测区域。"
        error={errors.hostedZoneId}
        wide
      >
        <Input
          value={draft.hostedZoneId}
          mono
          placeholder="example.com"
          onChange={(event) => set("hostedZoneId", event.target.value)}
        />
      </Field>
    )}
    {draft.dnsProvider !== AcmeDnsProvider.ROUTE53 &&
      draft.dnsProvider !== AcmeDnsProvider.GcpCloudDns &&
      draft.dnsProvider !== AcmeDnsProvider.Rfc2136 && (
        <ZoneCombobox
          provider={draft.dnsProvider}
          connectionId={draft.connectionId}
          value={draft.hostedZoneId}
          error={errors.hostedZoneId}
          onChange={(value) => set("hostedZoneId", value)}
        />
      )}
    <Field
      label="目录 URL"
      description="颁发您证书的 CA 的 ACME 目录。"
      error={errors.directoryUrl}
      wide
    >
      <Input
        value={draft.directoryUrl}
        mono
        placeholder="https://acme-v02.api.letsencrypt.org/directory"
        invalid={Boolean(errors.directoryUrl)}
        onChange={(event) => set("directoryUrl", event.target.value)}
      />
    </Field>
    {draft.directoryUrl.startsWith("http://") && (
      <Alert tone="warn">
        此目录通过明文 HTTP 提供服务，因此账户凭据和 EAB 密钥将以未加密方式发送。除非这是本地测试目录，否则请使用 HTTPS。
      </Alert>
    )}
    <Field
      label="账户邮箱"
      description="已在 CA 处注册，用于接收到期和账户通知。"
      error={errors.accountEmail}
      wide
    >
      <Input
        type="email"
        value={draft.accountEmail}
        placeholder="user@infisical.com"
        invalid={Boolean(errors.accountEmail)}
        onChange={(event) => set("accountEmail", event.target.value)}
      />
    </Field>
    <Field
      label="EAB 密钥标识符 (KID)"
      optional={!REQUIRED_EAB_DIRECTORIES.includes(draft.directoryUrl)}
      description="将此 ACME 账户绑定至您在 CA 的现有账户。DigiCert、ZeroSSL 和 Google Trust Services 等 CA 需要此项。"
      error={errors.eabKid}
      wide
    >
      <Input
        value={draft.eabKid}
        mono
        autoComplete="off"
        invalid={Boolean(errors.eabKid)}
        onChange={(event) => set("eabKid", event.target.value)}
      />
    </Field>
    <Field
      label="EAB HMAC 密钥"
      optional
      description="随密钥标识符一起颁发的 base64 编码 HMAC 密钥。两者需同时提供或同时留空。"
      wide
    >
      <Input
        type="password"
        value={draft.eabHmacKey}
        mono
        autoComplete="new-password"
        onPaste={(event) => {
          if (draft.eabHmacKey !== UNCHANGED_CREDENTIAL) return;
          event.preventDefault();
          set("eabHmacKey", event.clipboardData.getData("text"));
        }}
        onChange={(event) =>
          set(
            "eabHmacKey",
            draft.eabHmacKey === UNCHANGED_CREDENTIAL ? replacementOf(event) : event.target.value
          )
        }
      />
    </Field>
    <Field
      label="DNS 解析器"
      optional
      description="用于在质询验证期间检查 DNS 解析传播的自定义解析器 IP。留空则使用系统默认值。"
      error={errors.dnsResolver}
      wide
    >
      <Input
        width="md"
        value={draft.dnsResolver}
        mono
        placeholder="8.8.8.8"
        invalid={Boolean(errors.dnsResolver)}
        onChange={(event) => set("dnsResolver", event.target.value)}
      />
    </Field>
  </>
);

const RegionField = ({
  value,
  error,
  onChange
}: {
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) => (
  <Field label="区域" error={error} wide>
    <RegionCombobox
      label="区域"
      value={value}
      invalid={Boolean(error)}
      placeholder="选择区域"
      onValueChange={onChange}
    />
  </Field>
);

const DigiCertFields = ({ draft, errors, projectId, set, patch }: FieldsProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const connected = { enabled: Boolean(draft.connectionId) };
  const organizations = adapter.useDigiCertOrganizations(draft.connectionId, connected);
  const products = adapter.useDigiCertProducts(draft.connectionId, connected);
  const matching = (products.data ?? []).filter((product) =>
    draft.purpose === DigiCertCaPurpose.CodeSigning
      ? product.type === "code_signing_certificate"
      : product.type === "ssl_certificate" || !product.type
  );
  return (
    <>
      <ConnectionField
        app={AppConnection.DigiCert}
        projectId={projectId}
        label="DigiCert 连接"
        description={CONNECTION_DESCRIPTIONS[CaType.DIGICERT]}
        value={draft.connectionId}
        error={errors.connectionId}
        onChange={(id) => patch({ connectionId: id, organizationId: "", productNameId: "" })}
      />
      <Field
        label="组织"
        description="已通过验证并显示在所颁发证书上的 CertCentral 组织。"
        error={errors.organizationId}
        wide
      >
        <Combobox
          label="组织"
          value={draft.organizationId}
          disabled={!draft.connectionId}
          loading={Boolean(draft.connectionId) && organizations.isPending}
          invalid={Boolean(errors.organizationId)}
          placeholder={draft.connectionId ? "选择组织" : "请先选择连接"}
          options={(organizations.data ?? []).map((organization) => ({
            value: String(organization.id),
            label: organization.displayName || organization.name
          }))}
          onValueChange={(next) => set("organizationId", next)}
        />
      </Field>
      <Field label="用途" wide>
        <Select
          aria-label="用途"
          value={draft.purpose}
          options={[
            { value: DigiCertCaPurpose.Ssl, label: "SSL / TLS" },
            { value: DigiCertCaPurpose.CodeSigning, label: "代码签名" }
          ]}
          onValueChange={(next) => patch({ purpose: next as DigiCertCaPurpose, productNameId: "" })}
        />
      </Field>
      <Field
        label="产品"
        description="您的 CertCentral 授权。每个 CA 仅在单一产品下签发证书。"
        error={errors.productNameId}
        wide
      >
        <Combobox
          label="产品"
          value={draft.productNameId}
          disabled={!draft.connectionId}
          loading={Boolean(draft.connectionId) && products.isPending}
          invalid={Boolean(errors.productNameId)}
          placeholder={draft.connectionId ? "选择产品" : "请先选择连接"}
          options={matching.map((product) => ({
            value: product.nameId,
            label: product.name,
            meta: product.nameId
          }))}
          onValueChange={(next) => set("productNameId", next)}
        />
      </Field>
    </>
  );
};

const DigiCertContactFields = ({ draft, errors, patch }: FieldsProps) => (
  <Stack gap={16}>
    <Alert tone="info" title="需要已验证联系人">
      此组织尚未完成 DigiCert 代码签名验证，因此 DigiCert 将向该联系人发送用于启动组织验证的审批链接邮件。
    </Alert>
    {CONTACT_FIELDS.map(({ key, label, placeholder }) => (
      <Field key={key} label={label} error={errors[`contact.${key}`]} wide>
        <Input
          value={draft.contact[key]}
          type={key === "email" ? "email" : "text"}
          placeholder={placeholder}
          invalid={Boolean(errors[`contact.${key}`])}
          onChange={(event) => patch({ contact: { ...draft.contact, [key]: event.target.value } })}
        />
      </Field>
    ))}
  </Stack>
);

const AddZeroSslDnsZoneMenu = ({
  onAdd,
  disabledReason
}: {
  onAdd: (provider: AcmeDnsProvider) => void;
  disabledReason?: string;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="outline" size="sm" icon="plus" disabledReason={disabledReason}>
        添加 DNS 区域
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {DNS_PROVIDERS.map((provider) => (
        <DropdownMenuItem key={provider} onSelect={() => onAdd(provider)}>
          <ProviderLabel
            kind="app-connection"
            value={ACME_DNS_PROVIDER_APP_CONNECTION_MAP[provider]}
            size="sm"
          >
            {ACME_DNS_PROVIDER_NAME_MAP[provider]}
          </ProviderLabel>
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);

const ZeroSslDnsZonesSection = ({ draft, errors, projectId, set }: FieldsProps) => {
  const addZone = (provider: AcmeDnsProvider) => {
    const nextZone: DraftDnsZone = {
      key: `${provider}-${Date.now()}-${draft.dnsZones.length}`,
      provider,
      appConnectionId: "",
      hostedZoneId: "",
      gcpProjectId: ""
    };
    set("dnsZones", [...draft.dnsZones, nextZone]);
  };

  const updateZone = (index: number, patchZone: Partial<DraftDnsZone>) => {
    set(
      "dnsZones",
      draft.dnsZones.map((zone, i) => (i === index ? { ...zone, ...patchZone } : zone))
    );
  };

  const removeZone = (index: number) => {
    set(
      "dnsZones",
      draft.dnsZones.filter((_, i) => i !== index)
    );
  };

  const limitReason =
    draft.dnsZones.length >= ZEROSSL_MAX_DNS_ZONES
      ? `A CA can link up to ${ZEROSSL_MAX_DNS_ZONES} DNS zones`
      : undefined;

  return (
    <Stack gap={12}>
      <Inline gap={12} align="start" justify="between">
        <Stack gap={4}>
          <Inline gap={6} align="center">
            <Heading level={4} size="subsection">
              域名验证
            </Heading>
            <DocumentationLink href={CA_DOCS.zerossl} subject="ZeroSSL domain validation" />
          </Inline>
          <SmallText muted>
            关联 DNS 区域以自动完成 ZeroSSL 订单的 CNAME 域名验证。订单完成后，临时记录将被移除。如果订单中的任何域名不在这些区域内，整个订单将在 ZeroSSL 中等待手动验证。
          </SmallText>
        </Stack>
        {draft.dnsZones.length > 0 && (
          <AddZeroSslDnsZoneMenu onAdd={addZone} disabledReason={limitReason} />
        )}
      </Inline>
      {draft.dnsZones.length === 0 ? (
        <Card size="sm">
          <EmptyState
            size="sm"
            ghost={false}
            title="未关联任何 DNS 区域"
            actions={<AddZeroSslDnsZoneMenu onAdd={addZone} />}
          />
        </Card>
      ) : (
        draft.dnsZones.map((zone, index) => (
          <Card
            key={zone.key}
            variant="framed"
            size="sm"
            title={
              <ProviderLabel
                kind="app-connection"
                value={ACME_DNS_PROVIDER_APP_CONNECTION_MAP[zone.provider]}
                size="sm"
              >
                {ACME_DNS_PROVIDER_NAME_MAP[zone.provider]}
              </ProviderLabel>
            }
            action={
              <Button
                variant="ghost"
                size="sm"
                icon="trash"
                aria-label="移除 DNS 区域"
                onClick={() => removeZone(index)}
              />
            }
          >
            <Stack gap={12}>
              <ConnectionField
                app={ACME_DNS_PROVIDER_APP_CONNECTION_MAP[zone.provider]}
                projectId={projectId}
                label="DNS 连接"
                value={zone.appConnectionId}
                error={errors[`dnsZones.${index}.appConnectionId`]}
                onChange={(id) =>
                  updateZone(index, {
                    appConnectionId: id,
                    hostedZoneId: "",
                    gcpProjectId: ""
                  })
                }
              />
              {zone.provider === AcmeDnsProvider.ROUTE53 && (
                <Field
                  label="托管区域 ID"
                  description="用于写入临时 CNAME 验证记录的公共 Route 53 托管区。"
                  error={errors[`dnsZones.${index}.hostedZoneId`]}
                  wide
                >
                  <Input
                    value={zone.hostedZoneId}
                    mono
                    placeholder="Z040441124N1GOOMCQYX1"
                    invalid={Boolean(errors[`dnsZones.${index}.hostedZoneId`])}
                    onChange={(event) => updateZone(index, { hostedZoneId: event.target.value })}
                  />
                </Field>
              )}
              {zone.provider === AcmeDnsProvider.Rfc2136 && (
                <Field
                  label="区域"
                  description="服务器上用于写入临时 CNAME 验证记录的 DNS 区域。"
                  error={errors[`dnsZones.${index}.hostedZoneId`]}
                  wide
                >
                  <Input
                    value={zone.hostedZoneId}
                    mono
                    placeholder="example.com"
                    invalid={Boolean(errors[`dnsZones.${index}.hostedZoneId`])}
                    onChange={(event) => updateZone(index, { hostedZoneId: event.target.value })}
                  />
                </Field>
              )}
              {zone.provider === AcmeDnsProvider.GcpCloudDns && (
                <GcpZoneFields
                  connectionId={zone.appConnectionId}
                  projectValue={zone.gcpProjectId}
                  zoneValue={zone.hostedZoneId}
                  zoneDescription="The public Cloud DNS zone where temporary CNAME validation records are written."
                  errors={{
                    gcpProjectId: errors[`dnsZones.${index}.gcpProjectId`],
                    hostedZoneId: errors[`dnsZones.${index}.hostedZoneId`]
                  }}
                  onProjectChange={(value) =>
                    updateZone(index, { gcpProjectId: value, hostedZoneId: "" })
                  }
                  onZoneChange={(value) => updateZone(index, { hostedZoneId: value })}
                />
              )}
              {zone.provider !== AcmeDnsProvider.ROUTE53 &&
                zone.provider !== AcmeDnsProvider.Rfc2136 &&
                zone.provider !== AcmeDnsProvider.GcpCloudDns && (
                  <ZoneCombobox
                    provider={zone.provider}
                    connectionId={zone.appConnectionId}
                    value={zone.hostedZoneId}
                    description="用于写入临时 CNAME 验证记录的 DNS 区域。"
                    error={errors[`dnsZones.${index}.hostedZoneId`]}
                    onChange={(value) => updateZone(index, { hostedZoneId: value })}
                  />
                )}
            </Stack>
          </Card>
        ))
      )}
    </Stack>
  );
};

const ProviderFields = (props: FieldsProps & { csRequiresContact: boolean }) => {
  const { draft, errors, projectId, set } = props;
  const connection =
    draft.type === CaType.ACME || draft.type === CaType.DIGICERT ? undefined : (
      <ConnectionField
        app={PROVIDER_CONNECTION[draft.type]}
        projectId={projectId}
        label={
          CONNECTION_LABELS[draft.type] ??
          `${PROVIDERS.find((entry) => entry.type === draft.type)?.name} 连接`
        }
        description={CONNECTION_DESCRIPTIONS[draft.type]}
        value={draft.connectionId}
        error={errors.connectionId}
        onChange={(id) => set("connectionId", id)}
      />
    );
  switch (draft.type) {
    case CaType.ACME:
      return <AcmeFields {...props} />;
    case CaType.DIGICERT:
      return (
        <>
          <DigiCertFields {...props} />
          {props.csRequiresContact && <DigiCertContactFields {...props} />}
        </>
      );
    case CaType.ADCS:
      return (
        <>
          {connection}
          <Field
            label="CA 名称"
            optional
            description={
              <>
                AD CS CA 的公用名。仅当网关可通过 SMB（TCP 445）访问 CA 主机以自动发现时方可留空。如需查找，请运行{" "}
                <code>certutil -getreg CA\CommonName</code> 在 AD CS 服务器上。
              </>
            }
            wide
          >
            <Input
              value={draft.caName}
              placeholder="corp-DC01-CA"
              onChange={(event) => set("caName", event.target.value)}
            />
          </Field>
        </>
      );
    case CaType.AWS_PCA:
      return (
        <>
          {connection}
          <Field label="证书颁发机构 ARN" error={errors.certificateAuthorityArn} wide>
            <Input
              value={draft.certificateAuthorityArn}
              mono
              placeholder="arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/abc-123"
              invalid={Boolean(errors.certificateAuthorityArn)}
              onChange={(event) => set("certificateAuthorityArn", event.target.value)}
            />
          </Field>
          <RegionField
            value={draft.region}
            error={errors.region}
            onChange={(value) => set("region", value)}
          />
        </>
      );
    case CaType.GCP_CAS:
      return (
        <>
          {connection}
          <Field
            label="CA 池名称"
            description={`CA 池的完整资源名称：${GCP_CAS_CA_POOL_NAME_FORMAT}`}
            error={errors.caPoolName}
            wide
          >
            <Input
              value={draft.caPoolName}
              mono
              autoComplete="off"
              placeholder={GCP_CAS_CA_POOL_NAME_PLACEHOLDER}
              invalid={Boolean(errors.caPoolName)}
              onChange={(event) => set("caPoolName", event.target.value)}
            />
          </Field>
          {draft.gcpCasTier && (
            <Field label="层级" wide>
              <Input
                value={GCP_CAS_TIER_NAME_MAP[draft.gcpCasTier]}
                disabledReason="Set from the CA pool when this CA was created. You can only move this CA to a pool of the same tier."
              />
            </Field>
          )}
        </>
      );
    case CaType.AWS_ACM_PUBLIC_CA:
      return (
        <>
          {connection}
          <ConnectionField
            app={AppConnection.AWS}
            projectId={projectId}
            label="Route 53 连接"
            description="将 ACM CNAME 验证记录写入 Route 53。"
            value={draft.dnsConnectionId}
            error={errors.dnsConnectionId}
            onChange={(id) => set("dnsConnectionId", id)}
          />
          <Field
            label="托管区域 ID"
            description="拥有您要颁发证书的域名的 Route 53 托管区域。"
            error={errors.hostedZoneId}
            wide
          >
            <Input
              value={draft.hostedZoneId}
              mono
              placeholder="Z040441124N1GOOMCQYX1"
              invalid={Boolean(errors.hostedZoneId)}
              onChange={(event) => set("hostedZoneId", event.target.value)}
            />
          </Field>
          <RegionField
            value={draft.region}
            error={errors.region}
            onChange={(value) => set("region", value)}
          />
        </>
      );
    case CaType.VENAFI_TPP:
      return (
        <>
          {connection}
          <Field
            label="策略 DN"
            description="Venafi TPP 中用于管理证书的策略文件夹。"
            error={errors.policyDN}
            wide
          >
            <Input
              value={draft.policyDN}
              mono
              placeholder="\\VED\\Policy\\Certificates"
              invalid={Boolean(errors.policyDN)}
              onChange={(event) => set("policyDN", event.target.value)}
            />
          </Field>
        </>
      );
    case CaType.GODADDY:
      return (
        <>
          {connection}
          <Field label="产品类型" wide>
            <Select
              aria-label="产品类型"
              value={draft.productType}
              options={[{ value: GoDaddyProductType.DV_SSL, label: "DV SSL" }]}
              onValueChange={(next) => set("productType", next as GoDaddyProductType)}
            />
          </Field>
        </>
      );
    case CaType.ZEROSSL:
      return (
        <>
          {connection}
          <ZeroSslDnsZonesSection {...props} />
        </>
      );
    default:
      return connection ?? null;
  }
};

const useCodeSigningValidation = (draft?: Draft) => {
  const checkable =
    draft?.type === CaType.DIGICERT &&
    draft.purpose === DigiCertCaPurpose.CodeSigning &&
    Boolean(draft.connectionId && draft.organizationId && draft.productNameId);
  const { data, isPending } = useV4Adapter("certificateAuthorities").useDigiCertOrgValidation(
    draft?.connectionId ?? "",
    Number(draft?.organizationId ?? 0),
    draft?.productNameId ?? "",
    { enabled: checkable }
  );
  return {
    requiresContact: checkable && data?.isValidated === false,
    checking: checkable && !data && isPending
  };
};

const ProviderPicker = ({
  locked,
  onPick
}: {
  locked: (type: CaType) => boolean;
  onPick: (type: ExternalCaType) => void;
}) => (
  <TilePicker
    mediaStyle="logo"
    items={PROVIDERS.map((entry) => ({
      value: entry.type,
      title: entry.name,
      description: entry.description,
      ...(entry.image
        ? { media: <ProviderIcon icon={entry.image} alt="" size="fill" /> }
        : { icon: "lock" as const }),
      badge: locked(entry.type) && (
        <Badge size="sm" tone="info">
          企业版
        </Badge>
      ),
      keywords: [entry.description, ...entry.keywords]
    }))}
    onSelect={(type) => onPick(type as ExternalCaType)}
    searchLabel="Search providers"
    searchPlaceholder="搜索证书颁发机构"
    noun="certificate authorities"
  />
);

const ProviderHeading = ({
  type,
  pending,
  onChange
}: {
  type: CaType;
  pending: boolean;
  onChange: () => void;
}) => {
  const provider = PROVIDERS.find((entry) => entry.type === type);
  return (
    <Inline gap={12} align="center" justify="between">
      <Inline gap={8} align="center">
        {provider?.image ? <ProviderIcon icon={provider.image} alt="" /> : <Icon name="lock" />}
        <Heading level={3} size="subsection">
          {provider?.name}
        </Heading>
      </Inline>
      <Button
        variant="link"
        disabledReason={pending ? "Wait for the save to finish" : undefined}
        onClick={onChange}
      >
        更改提供商
      </Button>
    </Inline>
  );
};

const NameField = ({
  draft,
  error,
  editing,
  onChange
}: {
  draft: Draft;
  error?: string;
  editing: boolean;
  onChange: (name: string) => void;
}) => (
  <Field
    label="名称"
    description={editing ? undefined : "小写字母、数字和连字符。"}
    error={error}
    wide
  >
    <Input
      value={draft.name}
      disabled={editing}
      autoComplete="off"
      placeholder={editing ? undefined : suggestName(draft) || "my-external-ca"}
      invalid={Boolean(error)}
      onChange={(event) => onChange(event.target.value)}
    />
  </Field>
);

const useExternalCaDraft = (base?: Draft) => {
  const [edits, setEdits] = useState<Draft>();
  const [errors, setErrors] = useState<Errors>({});
  const draft = edits ?? base;

  const patch = (next: Partial<Draft>) => {
    if (!draft) return;
    setEdits({ ...draft, ...next });
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([key]) => !(key in next) && !("dnsZones" in next && key.startsWith("dnsZones."))
        )
      )
    );
  };

  return {
    draft,
    errors,
    setErrors,
    dirty: Boolean(edits) && JSON.stringify(edits) !== JSON.stringify(base),
    patch,
    set: <K extends keyof Draft>(key: K, value: Draft[K]) =>
      patch({ [key]: value } as Partial<Draft>),
    reset: () => {
      setEdits(undefined);
      setErrors({});
    }
  };
};

type DraftForm = ReturnType<typeof useExternalCaDraft>;

const ExternalCaForm = ({
  formId,
  ca,
  draft,
  form,
  projectId,
  pending,
  requiresContact,
  onChangeProvider,
  onSubmit
}: {
  formId: string;
  ca?: TUnifiedCertificateAuthority;
  draft: Draft;
  form: DraftForm;
  projectId: string;
  pending: boolean;
  requiresContact: boolean;
  onChangeProvider: () => void;
  onSubmit: () => void;
}) => (
  <form
    id={formId}
    noValidate
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    <Stack gap={16}>
      {ca ? (
        <Field label="CA ID" wide>
          <Input value={ca.id} mono readOnly />
        </Field>
      ) : (
        <ProviderHeading type={draft.type} pending={pending} onChange={onChangeProvider} />
      )}
      <NameField
        draft={draft}
        error={form.errors.name}
        editing={Boolean(ca)}
        onChange={(name) => form.set("name", name)}
      />
      <ProviderFields
        draft={draft}
        errors={form.errors}
        projectId={projectId}
        editing={Boolean(ca)}
        set={form.set}
        patch={form.patch}
        csRequiresContact={requiresContact}
      />
    </Stack>
  </form>
);

const useSaveExternalCa = (
  ca: TUnifiedCertificateAuthority | undefined,
  onCreated?: (ca: TUnifiedCertificateAuthority) => void
) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const create = adapter.useCreateCa();
  const update = adapter.useUpdateCa();

  const save = async (draft: Draft, configuration: ReturnType<typeof toConfiguration>) => {
    const body = { name: draft.name, type: draft.type, status: draft.status, configuration };
    try {
      if (ca) {
        await update.mutateAsync({ id: ca.id, ...body } as TUpdateCertificateAuthorityDTO);
        saved(`CA ${draft.name} updated`);
        return true;
      }
      const created = await create.mutateAsync(body as TCreateCertificateAuthorityDTO);
      saved(`CA ${draft.name} created`);
      onCreated?.(created);
      return true;
    } catch (error) {
      failed(ca ? "Could not update the CA" : "Could not create the CA", error);
      return false;
    }
  };

  return { save, pending: create.isPending || update.isPending };
};

const sheetTitle = (draft: Draft | undefined, editing: boolean) => {
  const provider = draft && PROVIDERS.find((entry) => entry.type === draft.type);
  if (!provider) return "Connect external CA";
  return (
    <ProviderLabel provider={provider}>
      {editing ? "编辑" : "创建"}{" "}
      {/\bCA\b/.test(provider.name) ? provider.name : `${provider.name} CA`}
    </ProviderLabel>
  );
};

const useFetchedCa = (open: boolean, ca?: TUnifiedCertificateAuthority) =>
  useV4Adapter("certificateAuthorities").useCa({
    caId: ca?.id ?? "",
    type: ca?.type ?? CaType.ACME,
    options: { enabled: open && Boolean(ca) }
  });

const ExternalCaFooterActions = ({
  formId,
  pending,
  checking,
  editing,
  onCancel
}: {
  formId: string;
  pending: boolean;
  checking: boolean;
  editing: boolean;
  onCancel: () => void;
}) => (
  <>
    <Button
      variant="accent"
      type="submit"
      form={formId}
      loading={pending}
      disabledReason={checking ? "Checking DigiCert validation" : undefined}
    >
      {editing ? "更新" : "创建"}
    </Button>
    <Button
      variant="outline"
      disabledReason={
        pending ? `Wait for the CA to be ${editing ? "updated" : "created"}` : undefined
      }
      onClick={onCancel}
    >
      取消
    </Button>
  </>
);

export const ExternalCaSheet = ({
  orgId,
  projectId,
  open,
  ca,
  onOpenChange,
  onCreated
}: {
  orgId: string;
  projectId: string;
  open: boolean;
  ca?: TUnifiedCertificateAuthority;
  onOpenChange: (open: boolean) => void;
  onCreated?: (ca: TUnifiedCertificateAuthority) => void;
}) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: plan } = adapter.useCaPlan(orgId);
  const { data: fetched, isPending: fetching } = useFetchedCa(open, ca);
  const { save, pending } = useSaveExternalCa(ca, onCreated);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const formId = useId();
  const [picked, setPicked] = useState<ExternalCaType>();
  const [discard, setDiscard] = useState<() => void>();
  const editing = Boolean(ca);
  const form = useExternalCaDraft(editing ? fetched && fromCa(fetched) : picked && blank(picked));
  const { draft } = form;
  const codeSigning = useCodeSigningValidation(draft);
  const locked = (type: CaType) => type !== CaType.ACME && !plan?.pkiEnterpriseCaIntegrations;

  const close = () => {
    form.reset();
    setPicked(undefined);
    onOpenChange(false);
  };

  const guarded = (action: () => void) => (form.dirty ? setDiscard(() => action) : action());

  const pick = (type: ExternalCaType) => {
    if (!locked(type)) {
      setPicked(type);
      return;
    }
    openUpgradeGate({
      intent: ExternalCertificateAuthoritiesUpgradeIntent,
      paywallKey: "cert-manager.external-ca-type"
    });
  };

  const submit = async () => {
    if (!draft) return;
    const next = validate(draft, editing, codeSigning.requiresContact);
    form.setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    const savedZeroSslDnsZones =
      fetched?.type === CaType.ZEROSSL ? fetched.configuration.dnsZones : undefined;
    if (
      await save(draft, toConfiguration(draft, codeSigning.requiresContact, savedZeroSslDnsZones))
    )
      close();
  };

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => !next && !pending && guarded(close)}>
        <SheetContent size="md" pending={pending || codeSigning.checking}>
          <SheetHeader>
            <SheetTitle>{sheetTitle(draft, editing)}</SheetTitle>
          </SheetHeader>
          <SheetBody>
            {!draft && editing && fetching && <Loader label="正在加载 CA" />}
            {!draft && !editing && <ProviderPicker locked={locked} onPick={pick} />}
            {draft && (
              <ExternalCaForm
                formId={formId}
                ca={ca}
                draft={draft}
                form={form}
                projectId={projectId}
                pending={pending}
                requiresContact={codeSigning.requiresContact}
                onChangeProvider={() =>
                  guarded(() => {
                    form.reset();
                    setPicked(undefined);
                  })
                }
                onSubmit={submit}
              />
            )}
          </SheetBody>
          {draft && (
            <SheetFooter>
              <ExternalCaFooterActions
                formId={formId}
                pending={pending}
                checking={codeSigning.checking}
                editing={editing}
                onCancel={() => guarded(close)}
              />
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
      <DiscardChangesAlertDialog
        open={Boolean(discard)}
        onOpenChange={(next) => !next && setDiscard(undefined)}
        onDiscard={() => {
          discard?.();
          form.reset();
          setDiscard(undefined);
        }}
        description="您的证书颁发机构配置将会丢失。"
      />
      {upgradeGate}
    </>
  );
};
