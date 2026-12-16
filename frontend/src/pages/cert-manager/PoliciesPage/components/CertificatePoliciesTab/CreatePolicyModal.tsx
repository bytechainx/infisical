/* eslint-disable no-nested-ternary */
import { forwardRef, ReactNode, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info, PencilIcon, Plus, ShieldCheck, Trash2, TriangleAlertIcon } from "lucide-react";

import {
  PostQuantumCertificatesUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  Checkbox,
  DocumentationLinkBadge,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  IconButton,
  Input,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Stepper,
  StepperList,
  StepperStep,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableHeadLabel,
  TableRow,
  TextArea,
  Toggle
} from "@app/components/v3";
import { useProject, useServerConfig, useSubscription } from "@app/context";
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
  CUSTOM_EXTENSION_INCLUDE_LABELS,
  customExtensionLabelFor,
  EXTENDED_KEY_USAGE_OPTIONS,
  formatExtendedKeyUsage,
  formatKeyUsage,
  groupCustomExtensionRows,
  isRequestReference,
  KEY_USAGE_OPTIONS,
  POLICY_PRESET_IDS,
  type PolicyPresetId,
  SAN_INCLUDE_OPTIONS,
  SAN_TYPE_OPTIONS,
  SUBJECT_ATTRIBUTE_INCLUDE_OPTIONS,
  SUBJECT_ATTRIBUTE_TYPE_OPTIONS,
  withIndefiniteArticle
} from "@app/helpers/certificateConstants";
import {
  isSupportedSanRuleValue,
  UNSUPPORTED_REFERENCE_MESSAGE
} from "@app/helpers/certificateUtils";
import {
  TCertificatePolicy,
  TCertificatePolicyRule,
  useCreateCertificatePolicy,
  useUpdateCertificatePolicy
} from "@app/hooks/api/certificatePolicies";
import {
  COMPOSITE_KEY_ALGORITHMS,
  getAlgorithmDisplayName,
  isAlgorithmUnavailableInFips,
  isPqcAlgorithm,
  NON_SIGNING_KEY_USAGES
} from "@app/hooks/api/certificates/constants";

import { RequestReferenceCombobox } from "../../../components/RequestReferenceCombobox";
import { PkiDocsUrls } from "../../../pki-docs-urls";
import {
  CUSTOM_EXTENSION_CRITICALITY_LABELS,
  CustomExtensionRuleDialog
} from "./CustomExtensionRuleDialog";
import { isValidDomainComponentSequence, PolicyFormData, policySchema } from "./shared";
import { CERTIFICATE_POLICY_PRESETS } from "./shared/policy-presets";

export type FormData = PolicyFormData;

type AttributeRow = NonNullable<FormData["attributes"]>[number];
type AttributeTransform = NonNullable<TCertificatePolicyRule["subject"]>[0];
type SanTransform = NonNullable<TCertificatePolicyRule["sans"]>[0];
type KeyUsagesTransform = TCertificatePolicyRule["keyUsages"];
type ExtendedKeyUsagesTransform = TCertificatePolicyRule["extendedKeyUsages"];
type AlgorithmsTransform = TCertificatePolicyRule["algorithms"];
type ValidityTransform = TCertificatePolicyRule["validity"];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  policy?: TCertificatePolicy;
  mode?: "create" | "edit";
  onComplete?: (policy: TCertificatePolicy) => void;
}

export type CertificatePolicyWizardHandle = {
  goNext: () => Promise<void>;
  submit: () => Promise<void>;
};

interface WizardProps {
  policy?: TCertificatePolicy;
  mode?: "create" | "edit";
  onComplete?: (policy: TCertificatePolicy) => void | Promise<void>;
  onFinish?: () => void;
  step: number;
  onStepChange: (step: number) => void;
  banner?: ReactNode;
  defaultName?: string;
  nameDescription?: ReactNode;
}

const ATTRIBUTE_TYPE_LABELS: Record<(typeof SUBJECT_ATTRIBUTE_TYPE_OPTIONS)[number], string> = {
  common_name: "Common Name (CN)",
  organization: "Organization (O)",
  organizational_unit: "Organizational Unit (OU)",
  country: "Country (C)",
  state: "State/Province (ST)",
  locality: "Locality (L)",
  domain_component: "Domain Component (DC)"
};

const ATTRIBUTE_TYPE_ABBREVIATIONS: Record<
  (typeof SUBJECT_ATTRIBUTE_TYPE_OPTIONS)[number],
  string
> = {
  common_name: "CN",
  organization: "O",
  organizational_unit: "OU",
  country: "C",
  state: "ST",
  locality: "L",
  domain_component: "DC"
};

const ATTRIBUTE_TYPE_PLACEHOLDERS: Record<(typeof SUBJECT_ATTRIBUTE_TYPE_OPTIONS)[number], string> =
  {
    common_name: "*.example.com",
    organization: "Acme Inc.",
    organizational_unit: "Engineering",
    country: "US",
    state: "California",
    locality: "San Francisco",
    domain_component: "corp,example,com"
  };

const SAN_TYPE_PLACEHOLDERS: Record<(typeof SAN_TYPE_OPTIONS)[number], string> = {
  dns_name: "*.example.com",
  ip_address: "10.0.0.1",
  email: "admin@example.com",
  uri: "spiffe://example.com/service",
  upn: "user@example.com"
};

const SAN_TYPE_LABELS: Record<(typeof SAN_TYPE_OPTIONS)[number], string> = {
  dns_name: "DNS Name",
  ip_address: "IP Address",
  email: "Email",
  uri: "URI",
  upn: "UPN"
};

const describeCommonNameSanRule = (
  sanType: (typeof SAN_TYPE_OPTIONS)[number],
  include: (typeof SAN_INCLUDE_OPTIONS)[number]
) => {
  const sanLabel = withIndefiniteArticle(`${SAN_TYPE_LABELS[sanType]} SAN`);
  if (include === CertSanInclude.MANDATORY)
    return `Certificates must include their common name as ${sanLabel}.`;
  if (include === CertSanInclude.PROHIBIT)
    return `The certificate's common name is refused as ${sanLabel}.`;
  return `The certificate's common name is allowed as ${sanLabel}.`;
};

const SUBJECT_ATTRIBUTE_LABELS: Record<(typeof SUBJECT_ATTRIBUTE_INCLUDE_OPTIONS)[number], string> =
  {
    required: "Require",
    optional: "Allow",
    prohibit: "Deny"
  };

const SAN_INCLUDE_LABELS: Record<(typeof SAN_INCLUDE_OPTIONS)[number], string> = {
  mandatory: "Require",
  optional: "Allow",
  prohibit: "Deny"
};

const SUBJECT_INCLUDE_RULE_KEYS: Record<
  CertSubjectAttributeInclude,
  "required" | "allowed" | "denied"
> = {
  [CertSubjectAttributeInclude.REQUIRED]: "required",
  [CertSubjectAttributeInclude.OPTIONAL]: "allowed",
  [CertSubjectAttributeInclude.PROHIBIT]: "denied"
};

const USAGE_POLICY_OPTIONS = [
  { value: "deny", label: "拒绝" },
  { value: "allow", label: "允许" },
  { value: "require", label: "要求" }
] as const;

type UsagePolicy = (typeof USAGE_POLICY_OPTIONS)[number]["value"];

const SIGNATURE_ALGORITHMS = [
  "SHA256-RSA",
  "SHA384-RSA",
  "SHA512-RSA",
  "SHA256-ECDSA",
  "SHA384-ECDSA",
  "SHA512-ECDSA",
  "ML-DSA-44",
  "ML-DSA-65",
  "ML-DSA-87",
  ...COMPOSITE_KEY_ALGORITHMS
] as const;

const KEY_ALGORITHMS = [
  "RSA-2048",
  "RSA-3072",
  "RSA-4096",
  "ECDSA-P256",
  "ECDSA-P384",
  "ECDSA-P521",
  "ML-DSA-44",
  "ML-DSA-65",
  "ML-DSA-87",
  ...COMPOSITE_KEY_ALGORITHMS
] as const;

const STEPS = [
  {
    name: "Basics",
    shortDescription: "Name and preset",
    title: "基础",
    subtitle: "为此策略命名，也可以选择从预设开始。",
    rightLabel: "BASICS",
    rightDescription:
      "A clear name and description help your team identify what this policy enforces. Applying a preset fills the remaining steps with a recommended baseline that you can refine as you go."
  },
  {
    name: "Subject",
    shortDescription: "Attributes and SANs",
    title: "主题",
    subtitle:
      "控制所签发证书中允许的主题属性和备用名称。",
    rightLabel: "SUBJECT",
    rightDescription:
      'By default, issued certificates may carry any subject attributes and subject alternative names. Enable a restriction to define exactly which values are allowed, required, or denied. A SAN value of "Same as common name" is compared with the common name of each request. Wildcard names are allowed unless you turn them off. Requests that fall outside those rules are rejected at issuance.'
  },
  {
    name: "Algorithms",
    shortDescription: "Signature and key",
    title: "算法",
    subtitle: "限制证书可以使用的签名和密钥算法。",
    rightLabel: "ALGORITHMS",
    rightDescription:
      "By default, any signature and key algorithm is accepted. Enable a restriction to limit issuance to the algorithms you approve. Requests using any other algorithm of that kind are rejected. To require that every certificate under this policy has a composite key and a composite signature, enable both the signature and key restrictions and allow only composite algorithms in each."
  },
  {
    name: "Key Usages",
    shortDescription: "Usages and EKUs",
    title: "密钥用途",
    subtitle: "选择证书可携带的密钥用法和扩展密钥用法。",
    rightLabel: "KEY USAGES",
    rightDescription:
      "By default, certificates may carry any key usages and extended key usages. Enable a restriction to mark each usage as required, allowed, or denied. Requests that fall outside those rules are rejected at issuance."
  },
  {
    name: "Custom Extensions",
    shortDescription: "Arbitrary OIDs",
    title: "自定义扩展",
    subtitle: "控制证书可携带的自定义 X.509 扩展。",
    rightLabel: "CUSTOM EXTENSIONS",
    rightDescription:
      "By default, certificates may carry any custom extension with any value. Enable a restriction to limit issuance to the OIDs you approve and the values they may take. Requests that fall outside those rules are rejected at issuance."
  },
  {
    name: "Constraints",
    shortDescription: "Validity and CA",
    title: "约束",
    subtitle: "可选地限制有效期并控制已签发证书的 CA 行为。",
    rightLabel: "CONSTRAINTS",
    rightDescription:
      "By default, validity and CA capability are unrestricted. Enable a restriction to cap the maximum validity period or control whether certificates can act as a CA, including path length limits."
  }
] as const;

export const CERTIFICATE_POLICY_STEPS = STEPS;

const SUBJECT_INCLUDE_VERBS: Record<CertSubjectAttributeInclude, string> = {
  [CertSubjectAttributeInclude.REQUIRED]: "Requires",
  [CertSubjectAttributeInclude.OPTIONAL]: "Allows",
  [CertSubjectAttributeInclude.PROHIBIT]: "Denies"
};

const AttributeRulePreview = ({
  type,
  include,
  value
}: {
  type: CertSubjectAttributeType;
  include: CertSubjectAttributeInclude;
  value: string;
}) => {
  const trimmed = value.trim();
  const verb = SUBJECT_INCLUDE_VERBS[include];
  const isDenyRule = include === CertSubjectAttributeInclude.PROHIBIT;

  if (type !== CertSubjectAttributeType.DOMAIN_COMPONENT || !trimmed) return null;

  if (!isValidDomainComponentSequence(trimmed)) {
    return (
      <p className="mt-2 pl-1 text-2xs text-danger">
        每个组件都必须非空，例如 corp,example,com。
      </p>
    );
  }

  const chain = trimmed.split(",").map((component) => component.trim());
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-1 text-2xs text-muted">
      <span>{verb}</span>
      <span className="font-mono text-label">
        {chain.map((component) => `DC=${component}`).join(",")}
      </span>
      <span>
        {isDenyRule ? "无论它们出现在链中的哪个位置" : chain.length > 1 ? "按此顺序" : ""}
      </span>
    </div>
  );
};

const DomainComponentHelp = ({ isDenyRule }: { isDenyRule: boolean }) => (
  <HoverCard openDelay={150} closeDelay={150}>
    <HoverCardTrigger asChild>
      <InputGroupButton aria-label="域组件格式">
        <Info />
      </InputGroupButton>
    </HoverCardTrigger>
    <HoverCardContent side="bottom" align="end" className="w-96">
      <p>
        域组件按有序链条组成。请按从最具体到最通用的顺序输入组件，并以逗号分隔。
      </p>
      <dl className="mt-2.5 grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1">
        <dt className="whitespace-nowrap text-muted">值</dt>
        <dd className="font-mono">corp,example,com</dd>
        <dt className={`whitespace-nowrap ${isDenyRule ? "text-danger" : "text-success"}`}>
          {isDenyRule ? "拒绝" : "匹配"}
        </dt>
        <dd className="font-mono">DC=corp,DC=example,DC=com</dd>
        <dt className="whitespace-nowrap text-danger">{isDenyRule ? "同时拒绝" : "拒绝"}</dt>
        <dd className="font-mono">
          {isDenyRule ? "DC=host,DC=corp,DC=example,DC=com" : "DC=com,DC=example,DC=corp"}
        </dd>
      </dl>
      <p className="mt-2.5">
        {isDenyRule
          ? "被拒绝的链无论出现在何处都会被拦截，因此拒绝某个域名即会拒绝其下的所有内容。"
          : "仅当请求的各个组成部分按位置逐一对齐时才会匹配。"}
      </p>
      <p className="mt-2">
        A <span className="font-mono text-accent">*</span> 匹配单个组件：{" "}
        <span className="font-mono">*,internal,example,com</span>.
      </p>
    </HoverCardContent>
  </HoverCard>
);

const DurationInput = ({
  field,
  error,
  onCustomPreset
}: {
  field: {
    value: number | undefined;
    onChange: (value: number | undefined) => void;
    onBlur: () => void;
    name: string;
    ref: React.Ref<HTMLInputElement>;
  };
  error?: { message?: string };
  onCustomPreset: () => void;
}) => {
  const [localValue, setLocalValue] = useState<string>(
    field.value !== undefined ? String(field.value) : ""
  );

  useEffect(() => {
    if (field.value !== undefined) {
      setLocalValue(String(field.value));
    }
  }, [field.value]);

  return (
    <Field className="flex-1">
      <FieldLabel>时长</FieldLabel>
      <FieldContent>
        <Input
          type="number"
          min={1}
          isError={Boolean(error)}
          value={localValue}
          onChange={(e) => {
            const rawValue = e.target.value;
            setLocalValue(rawValue);
            onCustomPreset();

            if (rawValue === "") {
              return;
            }

            const parsed = parseInt(rawValue, 10);
            if (!Number.isNaN(parsed) && parsed > 0) {
              field.onChange(parsed);
            }
          }}
          onBlur={() => {
            if (localValue === "" || Number.isNaN(parseInt(localValue, 10))) {
              setLocalValue(field.value !== undefined ? String(field.value) : "365");
              if (field.value === undefined) {
                field.onChange(365);
              }
            }
            field.onBlur();
          }}
        />
        <FieldError errors={[error]} />
      </FieldContent>
    </Field>
  );
};

const SectionToggle = ({
  title,
  description,
  enabled,
  onChange,
  error,
  children
}: {
  title: string;
  description: string;
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  error?: string;
  children?: ReactNode;
}) => (
  <div>
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="mt-0.5 text-xs text-muted">{description}</p>
      </div>
      <Toggle checked={enabled} onCheckedChange={onChange} variant="project" aria-label={title} />
    </div>
    {enabled && children && <div className="mt-4">{children}</div>}
    {error && <p className="mt-2 text-xs text-danger">{error}</p>}
  </div>
);

export const CertificatePolicyWizard = forwardRef<CertificatePolicyWizardHandle, WizardProps>(
  (
    {
      policy,
      mode = "create",
      onComplete,
      onFinish,
      step,
      onStepChange,
      banner,
      defaultName,
      nameDescription
    },
    ref
  ) => {
    const { currentProject } = useProject();
    const { subscription } = useSubscription();
    const { config } = useServerConfig();
    const { openUpgradeGate, upgradeGate } = useUpgradeGate();
    const createPolicy = useCreateCertificatePolicy();
    const updatePolicy = useUpdateCertificatePolicy();

    const isEdit = mode === "edit" && policy;

    const currentStep = STEPS[step];
    const setStep = (next: number) => onStepChange(Math.min(Math.max(next, 0), STEPS.length - 1));

    const [restrictSubject, setRestrictSubject] = useState(false);
    const [restrictSans, setRestrictSans] = useState(false);
    const [restrictSignature, setRestrictSignature] = useState(false);
    const [restrictKeyAlg, setRestrictKeyAlg] = useState(false);
    const [restrictKeyUsages, setRestrictKeyUsages] = useState(false);
    const [restrictExtendedKeyUsages, setRestrictExtendedKeyUsages] = useState(false);
    const [restrictValidity, setRestrictValidity] = useState(false);
    const [configureBasicConstraints, setConfigureBasicConstraints] = useState(false);
    const [restrictCustomExtensions, setRestrictCustomExtensions] = useState(false);
    const [isCustomExtensionDialogOpen, setIsCustomExtensionDialogOpen] = useState(false);
    const [editingCustomExtensionIndex, setEditingCustomExtensionIndex] = useState<number | null>(
      null
    );

    const [errors, setErrors] = useState<Record<string, string>>({});
    const clearError = (key: string) =>
      setErrors((prev) => {
        if (!prev[key]) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });

    const toAttributeRows = (
      type: CertSubjectAttributeType,
      values: string[] | undefined,
      include: CertSubjectAttributeInclude
    ): AttributeRow[] =>
      Array.isArray(values) ? values.map((value) => ({ type, include, value: [value] })) : [];

    const convertApiToUiFormat = (policyData: TCertificatePolicy): FormData => {
      const attributes: FormData["attributes"] = Array.isArray(policyData.subject)
        ? policyData.subject.flatMap((subj) => {
            const type = subj.type as CertSubjectAttributeType;
            return [
              ...toAttributeRows(type, subj.required, CertSubjectAttributeInclude.REQUIRED),
              ...toAttributeRows(type, subj.allowed, CertSubjectAttributeInclude.OPTIONAL),
              ...toAttributeRows(type, subj.denied, CertSubjectAttributeInclude.PROHIBIT)
            ];
          })
        : [];

      const subjectAlternativeNames: FormData["subjectAlternativeNames"] = [];
      if (policyData.sans && Array.isArray(policyData.sans)) {
        policyData.sans.forEach((san) => {
          if (san.required && Array.isArray(san.required)) {
            san.required.forEach((requiredValue) => {
              subjectAlternativeNames.push({
                type: san.type as CertSubjectAlternativeNameType,
                include: CertSanInclude.MANDATORY,
                value: [requiredValue]
              });
            });
          }
          if (san.allowed && Array.isArray(san.allowed)) {
            san.allowed.forEach((allowedValue) => {
              subjectAlternativeNames.push({
                type: san.type as CertSubjectAlternativeNameType,
                include: CertSanInclude.OPTIONAL,
                value: [allowedValue]
              });
            });
          }
          if (san.denied && Array.isArray(san.denied)) {
            san.denied.forEach((deniedValue) => {
              subjectAlternativeNames.push({
                type: san.type as CertSubjectAlternativeNameType,
                include: CertSanInclude.PROHIBIT,
                value: [deniedValue]
              });
            });
          }
        });
      }

      const keyUsages = {
        requiredUsages: (policyData.keyUsages?.required || []) as CertKeyUsageType[],
        optionalUsages: (policyData.keyUsages?.allowed || []) as CertKeyUsageType[]
      };

      const extendedKeyUsages = {
        requiredUsages: (policyData.extendedKeyUsages?.required ||
          []) as CertExtendedKeyUsageType[],
        optionalUsages: (policyData.extendedKeyUsages?.allowed || []) as CertExtendedKeyUsageType[]
      };

      const validity = policyData.validity?.max
        ? (() => {
            const maxValue = policyData.validity.max;
            if (maxValue.length < 2)
              return { maxDuration: { value: 365, unit: CertDurationUnit.DAYS } };

            const lastChar = maxValue.slice(-1);
            const numberPart = maxValue.slice(0, -1);
            const value = parseInt(numberPart, 10);

            if (Number.isNaN(value) || value <= 0 || numberPart !== value.toString()) {
              return { maxDuration: { value: 365, unit: CertDurationUnit.DAYS } };
            }

            let unit: CertDurationUnit = CertDurationUnit.DAYS;
            if (lastChar === "h") {
              unit = CertDurationUnit.HOURS;
            } else if (lastChar === "d") {
              unit = CertDurationUnit.DAYS;
            } else if (lastChar === "m") {
              unit = CertDurationUnit.MONTHS;
            } else if (lastChar === "y") {
              unit = CertDurationUnit.YEARS;
            }

            return { maxDuration: { value, unit } };
          })()
        : { maxDuration: { value: 365, unit: CertDurationUnit.DAYS } };

      const signatureAlgorithm = {
        allowedAlgorithms: policyData.algorithms?.signature || []
      };

      const keyAlgorithm = {
        allowedKeyTypes: policyData.algorithms?.keyAlgorithm || []
      };

      const basicConstraints: FormData["basicConstraints"] = {
        isCA: (policyData.basicConstraints?.isCA as CertPolicyState) || CertPolicyState.DENIED,
        maxPathLength: policyData.basicConstraints?.maxPathLength ?? undefined
      };

      const customExtensions: FormData["customExtensions"] = [];
      (policyData.customExtensions ?? []).forEach((rule) => {
        const base = {
          oid: rule.oid,
          label: rule.label ?? "",
          critical: (rule.critical ?? "") as CertExtensionCriticality | ""
        };
        (
          [
            [CertExtensionInclude.REQUIRED, rule.required],
            [CertExtensionInclude.ALLOWED, rule.allowed],
            [CertExtensionInclude.DENIED, rule.denied]
          ] as const
        ).forEach(([include, values]) => {
          (values ?? []).forEach((value) => customExtensions.push({ ...base, include, value }));
        });
      });

      return {
        preset: POLICY_PRESET_IDS.CUSTOM,
        name: policyData.name || "",
        description: policyData.description || "",
        attributes,
        subjectAlternativeNames,
        keyUsages,
        extendedKeyUsages,
        validity,
        signatureAlgorithm,
        keyAlgorithm,
        basicConstraints,
        allowWildcardCertificates: policyData.allowWildcardCertificates,
        customExtensions
      };
    };

    const getDefaultValues = (): FormData & { preset: PolicyPresetId } => {
      return {
        preset: POLICY_PRESET_IDS.CUSTOM,
        name: defaultName ?? "",
        description: "",
        basicConstraints: {
          isCA: CertPolicyState.DENIED,
          maxPathLength: undefined
        },
        allowWildcardCertificates: true,
        attributes: [],
        keyUsages: { requiredUsages: [], optionalUsages: [] },
        extendedKeyUsages: { requiredUsages: [], optionalUsages: [] },
        subjectAlternativeNames: [],
        validity: {
          maxDuration: { value: 365, unit: CertDurationUnit.DAYS }
        },
        signatureAlgorithm: {
          allowedAlgorithms: []
        },
        keyAlgorithm: {
          allowedKeyTypes: []
        }
      };
    };

    const { control, handleSubmit, reset, watch, setValue, trigger } = useForm<
      FormData & { preset: PolicyPresetId }
    >({
      resolver: zodResolver(policySchema),
      defaultValues: getDefaultValues(),
      mode: "onChange",
      reValidateMode: "onChange",
      criteriaMode: "all"
    });

    const resetToggles = (source?: TCertificatePolicy) => {
      setRestrictSubject(Boolean(source?.subject));
      setRestrictSans(Boolean(source?.sans));
      setRestrictSignature(Boolean(source?.algorithms?.signature?.length));
      setRestrictKeyAlg(Boolean(source?.algorithms?.keyAlgorithm?.length));
      setRestrictKeyUsages(Boolean(source?.keyUsages));
      setRestrictExtendedKeyUsages(Boolean(source?.extendedKeyUsages));
      setRestrictValidity(Boolean(source?.validity?.max));
      setConfigureBasicConstraints(Boolean(source?.basicConstraints?.isCA));
      setRestrictCustomExtensions(Boolean(source?.customExtensions));
      setErrors({});
    };

    useEffect(() => {
      if (isEdit && policy) {
        const convertedData = convertApiToUiFormat(policy);
        reset({ ...convertedData, preset: POLICY_PRESET_IDS.CUSTOM });
        resetToggles(policy);
      } else if (!isEdit) {
        reset(getDefaultValues());
        resetToggles();
      }
      setStep(0);
    }, [isEdit, policy, reset]);

    const watchedAttributes = watch("attributes") || [];
    const watchedSans = watch("subjectAlternativeNames") || [];
    const watchedKeyUsages = watch("keyUsages") || { requiredUsages: [], optionalUsages: [] };
    const watchedExtendedKeyUsages = watch("extendedKeyUsages") || {
      requiredUsages: [],
      optionalUsages: []
    };
    const watchedPreset = watch("preset") || POLICY_PRESET_IDS.CUSTOM;
    const watchedSignatureAlgs = watch("signatureAlgorithm")?.allowedAlgorithms || [];
    const watchedKeyAlgs = watch("keyAlgorithm")?.allowedKeyTypes || [];
    const watchedIsCAPolicy = watch("basicConstraints.isCA") || CertPolicyState.DENIED;
    const watchedAllowWildcards = watch("allowWildcardCertificates");
    const watchedCustomExtensions = watch("customExtensions") || [];

    const markCustomPreset = () => {
      if (watchedPreset !== POLICY_PRESET_IDS.CUSTOM) {
        setValue("preset", POLICY_PRESET_IDS.CUSTOM);
      }
    };

    const removeCustomExtension = (index: number) => {
      setValue(
        "customExtensions",
        watchedCustomExtensions.filter((_, i) => i !== index)
      );
      clearError("customExtensions");
      markCustomPreset();
    };

    const handlePresetChange = async (presetId: PolicyPresetId) => {
      setValue("preset", presetId);

      if (presetId === POLICY_PRESET_IDS.CUSTOM) {
        await trigger();
        return;
      }

      const selectedPreset = CERTIFICATE_POLICY_PRESETS.find((p) => p.id === presetId);
      if (selectedPreset) {
        const { formData } = selectedPreset;
        if (formData.keyUsages) setValue("keyUsages", formData.keyUsages);
        if (formData.extendedKeyUsages) setValue("extendedKeyUsages", formData.extendedKeyUsages);
        if (formData.attributes) setValue("attributes", formData.attributes);
        if (formData.subjectAlternativeNames)
          setValue("subjectAlternativeNames", formData.subjectAlternativeNames);
        if (formData.signatureAlgorithm)
          setValue("signatureAlgorithm", formData.signatureAlgorithm);
        if (formData.keyAlgorithm) setValue("keyAlgorithm", formData.keyAlgorithm);
        if (formData.basicConstraints) setValue("basicConstraints", formData.basicConstraints);
        if (formData.validity) setValue("validity", formData.validity);

        setRestrictSubject(Boolean(formData.attributes?.length));
        setRestrictSans(Boolean(formData.subjectAlternativeNames?.length));
        setValue("customExtensions", []);
        setRestrictCustomExtensions(false);
        setRestrictSignature(Boolean(formData.signatureAlgorithm?.allowedAlgorithms?.length));
        setRestrictKeyAlg(Boolean(formData.keyAlgorithm?.allowedKeyTypes?.length));
        setRestrictKeyUsages(
          Boolean(
            formData.keyUsages?.requiredUsages?.length || formData.keyUsages?.optionalUsages?.length
          )
        );
        setRestrictExtendedKeyUsages(
          Boolean(
            formData.extendedKeyUsages?.requiredUsages?.length ||
            formData.extendedKeyUsages?.optionalUsages?.length
          )
        );
        setRestrictValidity(Boolean(formData.validity?.maxDuration));
        setConfigureBasicConstraints(
          Boolean(
            formData.basicConstraints?.isCA &&
            formData.basicConstraints.isCA !== CertPolicyState.DENIED
          )
        );

        await trigger();
      }
    };

    const mergeRuleValues = (
      existing: string[] | undefined,
      incoming: string[] | undefined
    ): string[] => Array.from(new Set([...(existing || []), ...(incoming || [])]));

    const consolidateByType = <
      T extends {
        type: string;
        allowed?: string[];
        required?: string[];
        denied?: string[];
      }
    >(
      items: T[]
    ): T[] => {
      const consolidated = new Map<string, T>();

      items.forEach((item) => {
        const existing = consolidated.get(item.type);
        if (existing) {
          const mergedItem = {
            ...item,
            allowed: mergeRuleValues(existing.allowed, item.allowed),
            required: mergeRuleValues(existing.required, item.required),
            denied: mergeRuleValues(existing.denied, item.denied)
          } as T;

          if (mergedItem.allowed?.length === 0) delete mergedItem.allowed;
          if (mergedItem.required?.length === 0) delete mergedItem.required;
          if (mergedItem.denied?.length === 0) delete mergedItem.denied;

          consolidated.set(item.type, mergedItem);
        } else {
          consolidated.set(item.type, item);
        }
      });

      return Array.from(consolidated.values());
    };

    const transformToApiFormat = (data: FormData) => {
      const subjectRaw =
        data.attributes?.map((attr): AttributeTransform => {
          const ruleKey = SUBJECT_INCLUDE_RULE_KEYS[attr.include];

          const values = attr.value || [];
          return {
            type: attr.type,
            ...(values.length > 0 ? { [ruleKey]: values } : {})
          } as AttributeTransform;
        }) || [];

      const sansRaw =
        data.subjectAlternativeNames?.map((san) => {
          const result: SanTransform = { type: san.type };
          if (san.include === CertSanInclude.MANDATORY && san.value && san.value.length > 0) {
            result.required = san.value;
          } else if (san.include === CertSanInclude.OPTIONAL && san.value && san.value.length > 0) {
            result.allowed = san.value;
          } else if (san.include === CertSanInclude.PROHIBIT && san.value && san.value.length > 0) {
            result.denied = san.value;
          }
          return result;
        }) || [];

      const subject = restrictSubject ? consolidateByType(subjectRaw) : null;
      const sans = restrictSans ? consolidateByType(sansRaw) : null;

      const keyUsages: KeyUsagesTransform | null = restrictKeyUsages
        ? {
            required: data.keyUsages?.requiredUsages ?? [],
            allowed: data.keyUsages?.optionalUsages ?? []
          }
        : null;

      const extendedKeyUsages: ExtendedKeyUsagesTransform | null = restrictExtendedKeyUsages
        ? {
            required: data.extendedKeyUsages?.requiredUsages ?? [],
            allowed: data.extendedKeyUsages?.optionalUsages ?? []
          }
        : null;

      const algorithms: AlgorithmsTransform = {};
      if (restrictSignature && data.signatureAlgorithm?.allowedAlgorithms?.length) {
        algorithms.signature = data.signatureAlgorithm
          .allowedAlgorithms as NonNullable<AlgorithmsTransform>["signature"];
      }
      if (restrictKeyAlg && data.keyAlgorithm?.allowedKeyTypes?.length) {
        algorithms.keyAlgorithm = data.keyAlgorithm
          .allowedKeyTypes as NonNullable<AlgorithmsTransform>["keyAlgorithm"];
      }

      const validity: ValidityTransform = {};
      if (restrictValidity && data.validity?.maxDuration) {
        let unit = "d";
        if (data.validity.maxDuration.unit === CertDurationUnit.HOURS) {
          unit = "h";
        } else if (data.validity.maxDuration.unit === CertDurationUnit.DAYS) {
          unit = "d";
        } else if (data.validity.maxDuration.unit === CertDurationUnit.MONTHS) {
          unit = "m";
        } else {
          unit = "y";
        }
        validity.max = `${data.validity.maxDuration.value}${unit}`;
      }

      const basicConstraints = configureBasicConstraints
        ? {
            isCA: data.basicConstraints?.isCA ?? CertPolicyState.DENIED,
            maxPathLength:
              data.basicConstraints?.isCA && data.basicConstraints.isCA !== CertPolicyState.DENIED
                ? (data.basicConstraints.maxPathLength ?? undefined)
                : undefined
          }
        : null;

      const customExtensions = restrictCustomExtensions
        ? groupCustomExtensionRows(data.customExtensions)
        : null;

      return {
        name: data.name,
        description: data.description,
        subject,
        sans,
        keyUsages,
        extendedKeyUsages,
        algorithms: algorithms.signature || algorithms.keyAlgorithm ? algorithms : null,
        validity: validity.max ? validity : null,
        basicConstraints,
        allowWildcardCertificates: data.allowWildcardCertificates,
        customExtensions
      };
    };

    const onFormSubmit = async (data: FormData) => {
      if (!currentProject?.id && !isEdit) return;

      const hasEmptyAttributeValues =
        restrictSubject &&
        data.attributes?.some(
          (attr) => !attr.value || attr.value.length === 0 || attr.value.some((v) => !v.trim())
        );

      const hasEmptySanValues =
        restrictSans &&
        data.subjectAlternativeNames?.some(
          (san) => !san.value || san.value.length === 0 || san.value.some((v) => !v.trim())
        );

      if (hasEmptyAttributeValues || hasEmptySanValues) {
        createNotification({
          text: "所有配置的主体或 SAN 值均不能为空。如有需要，请使用通配符 (*)。",
          type: "error"
        });
        return;
      }

      const hasInvalidDomainComponentSequence =
        restrictSubject &&
        data.attributes?.some(
          (attr) =>
            attr.type === CertSubjectAttributeType.DOMAIN_COMPONENT &&
            attr.value?.some((value) => !isValidDomainComponentSequence(value))
        );

      if (hasInvalidDomainComponentSequence) {
        createNotification({
          text: "序列中的每个域组件都必须非空，例如 corp,example,com。",
          type: "error"
        });
        return;
      }

      const transformedData = transformToApiFormat(data);

      if (isEdit) {
        await updatePolicy.mutateAsync({ policyId: policy.id, ...transformedData });
      } else {
        if (!currentProject?.id) {
          throw new Error("Certificate Manager could not be loaded. Please refresh and try again.");
        }
        const createdPolicy = await createPolicy.mutateAsync({
          projectId: currentProject.id,
          ...transformedData
        });
        await onComplete?.(createdPolicy);
      }

      createNotification({
        text: `证书策略 ${isEdit ? "updated" : "created"} 成功`,
        type: "success"
      });

      reset();
      onFinish?.();
    };

    const addAttribute = () => {
      setValue("attributes", [
        ...watchedAttributes,
        {
          type: SUBJECT_ATTRIBUTE_TYPE_OPTIONS[0],
          include: SUBJECT_ATTRIBUTE_INCLUDE_OPTIONS[1],
          value: []
        }
      ]);
      clearError("subject");
      markCustomPreset();
    };

    const removeAttribute = (index: number) => {
      setValue(
        "attributes",
        watchedAttributes.filter((_, i) => i !== index)
      );
      markCustomPreset();
    };

    const addSan = () => {
      setValue("subjectAlternativeNames", [
        ...watchedSans,
        { type: SAN_TYPE_OPTIONS[0], include: SAN_INCLUDE_OPTIONS[1], value: [] }
      ]);
      clearError("sans");
      markCustomPreset();
    };

    const removeSan = (index: number) => {
      setValue(
        "subjectAlternativeNames",
        watchedSans.filter((_, i) => i !== index)
      );
      markCustomPreset();
    };

    const keyUsagePolicyOf = (usage: CertKeyUsageType): UsagePolicy => {
      if (watchedKeyUsages.requiredUsages.includes(usage)) return "require";
      if (watchedKeyUsages.optionalUsages.includes(usage)) return "allow";
      return "deny";
    };

    const setKeyUsagePolicy = (usage: CertKeyUsageType, policyValue: UsagePolicy) => {
      const required = watchedKeyUsages.requiredUsages.filter((u) => u !== usage);
      const optional = watchedKeyUsages.optionalUsages.filter((u) => u !== usage);
      if (policyValue === "require") required.push(usage);
      else if (policyValue === "allow") optional.push(usage);
      setValue("keyUsages", { requiredUsages: required, optionalUsages: optional });
      clearError("keyUsages");
      markCustomPreset();
    };

    const extendedKeyUsagePolicyOf = (usage: CertExtendedKeyUsageType): UsagePolicy => {
      if (watchedExtendedKeyUsages.requiredUsages.includes(usage)) return "require";
      if (watchedExtendedKeyUsages.optionalUsages.includes(usage)) return "allow";
      return "deny";
    };

    const setExtendedKeyUsagePolicy = (
      usage: CertExtendedKeyUsageType,
      policyValue: UsagePolicy
    ) => {
      const required = watchedExtendedKeyUsages.requiredUsages.filter((u) => u !== usage);
      const optional = watchedExtendedKeyUsages.optionalUsages.filter((u) => u !== usage);
      if (policyValue === "require") required.push(usage);
      else if (policyValue === "allow") optional.push(usage);
      setValue("extendedKeyUsages", { requiredUsages: required, optionalUsages: optional });
      clearError("extendedKeyUsages");
      markCustomPreset();
    };

    const toggleAlgorithm = (
      fieldName: "signatureAlgorithm" | "keyAlgorithm",
      key: "allowedAlgorithms" | "allowedKeyTypes",
      current: string[],
      value: string,
      checked: boolean
    ) => {
      const next = checked ? [...current, value] : current.filter((v) => v !== value);
      setValue(fieldName, { [key]: next } as never);
      clearError(fieldName === "signatureAlgorithm" ? "signature" : "keyAlgorithm");
      if (fieldName === "keyAlgorithm") clearError("keyUsages");
      markCustomPreset();
    };

    const getStepErrors = (stepIndex: number): Record<string, string> => {
      const stepErrors: Record<string, string> = {};

      if (stepIndex === 1) {
        if (restrictSubject && watchedAttributes.some((a) => !a.value?.[0]?.trim())) {
          stepErrors.subject = "Every subject attribute needs a value (use * for any).";
        }
        if (restrictSans && watchedSans.some((s) => !s.value?.[0]?.trim())) {
          stepErrors.sans = "Every subject alternative name needs a value (use * for any).";
        }
        if (
          restrictSans &&
          watchedSans.some((san) =>
            (san.value ?? []).some((value) => !isSupportedSanRuleValue(value))
          )
        ) {
          stepErrors.sans = UNSUPPORTED_REFERENCE_MESSAGE;
        }
        const allowsCommonName =
          !restrictSubject ||
          watchedAttributes.some(
            (attribute) =>
              attribute.type === CertSubjectAttributeType.COMMON_NAME &&
              attribute.include !== CertSubjectAttributeInclude.PROHIBIT
          );
        if (
          restrictSans &&
          !allowsCommonName &&
          watchedSans.some((san) => isRequestReference(san.value?.[0] ?? ""))
        ) {
          stepErrors.sans =
            'To use "Same as common name", allow a common name (CN) in the subject attributes above.';
        }
      }

      if (stepIndex === 4 && restrictCustomExtensions) {
        if (watchedCustomExtensions.some((extension) => !extension.oid?.trim())) {
          stepErrors.customExtensions = "Every custom extension needs an OID.";
        } else if (watchedCustomExtensions.some((extension) => !extension.value?.trim())) {
          stepErrors.customExtensions =
            "Every custom extension rule needs a value pattern (use * for any).";
        }
      }

      if (stepIndex === 2) {
        if (restrictSignature && !watchedSignatureAlgs.length) {
          stepErrors.signature =
            "Select at least one signature algorithm, or turn off the restriction.";
        }
        if (restrictKeyAlg && !watchedKeyAlgs.length) {
          stepErrors.keyAlgorithm =
            "Select at least one key algorithm, or turn off the restriction.";
        }
      }

      if (stepIndex === 3 && restrictKeyUsages && restrictKeyAlg) {
        const requiredNonSigning = (watchedKeyUsages.requiredUsages ?? []).filter((usage) =>
          NON_SIGNING_KEY_USAGES.includes(usage)
        );
        if (
          requiredNonSigning.length &&
          watchedKeyAlgs.length &&
          watchedKeyAlgs.every((algorithm) => isPqcAlgorithm(algorithm))
        ) {
          const labels = requiredNonSigning.map((usage) => formatKeyUsage(usage));
          const usages =
            labels.length > 1
              ? `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`
              : labels[0];
          stepErrors.keyUsages = `${usages} can't be required here. This policy allows only post-quantum and composite keys, and those keys can only sign. Set ${labels.length > 1 ? "these usages" : "this usage"} to Allow or Deny, or allow an RSA or ECDSA key on the Algorithms step.`;
        }
      }

      return stepErrors;
    };

    const validateStep = (): boolean => {
      const stepErrors = getStepErrors(step);
      setErrors(stepErrors);
      return Object.keys(stepErrors).length === 0;
    };

    const submit = async () => {
      const invalidStepIndex = STEPS.findIndex((_, i) => Object.keys(getStepErrors(i)).length > 0);
      if (invalidStepIndex >= 0) {
        setErrors(getStepErrors(invalidStepIndex));
        setStep(invalidStepIndex);
        createNotification({
          text: "请在保存前修复突出显示的错误。",
          type: "error"
        });
        return;
      }
      await handleSubmit(onFormSubmit, (formErrors) => {
        if (formErrors.name) setStep(0);
        createNotification({
          text: "请在保存前修复突出显示的错误。",
          type: "error"
        });
      })();
    };

    const goNext = async () => {
      if (step === 0) {
        const ok = await trigger(["name"]);
        if (!ok) return;
      }
      if (!validateStep()) return;
      setStep(step + 1);
    };

    const renderUsageGrid = (
      options: readonly string[],
      policyOf: (u: never) => UsagePolicy,
      onChange: (u: never, p: UsagePolicy) => void,
      formatter: (u: never) => string
    ) => (
      <div className="grid grid-cols-2 gap-x-6 gap-y-3">
        {options.map((usage) => (
          <div key={usage} className="flex items-center justify-between gap-2">
            <span className="text-sm leading-tight text-balance text-foreground">
              {formatter(usage as never)}
            </span>
            <Select
              value={policyOf(usage as never)}
              onValueChange={(value) => onChange(usage as never, value as UsagePolicy)}
            >
              <SelectTrigger className="w-24 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper">
                {USAGE_POLICY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ))}
      </div>
    );

    const renderAlgorithmGrid = (
      options: readonly string[],
      selected: string[],
      fieldName: "signatureAlgorithm" | "keyAlgorithm",
      key: "allowedAlgorithms" | "allowedKeyTypes"
    ) => (
      <div className="grid grid-cols-2 gap-3">
        {options.map((alg) => {
          const isSelected = selected.includes(alg);
          const isPqcGated = isPqcAlgorithm(alg) && !subscription?.pkiPqc;
          return (
            <div key={alg} className="flex items-center gap-3">
              <Checkbox
                id={`${fieldName}-${alg}`}
                variant="project"
                isChecked={isSelected}
                isDisabled={!isSelected && isAlgorithmUnavailableInFips(alg, config.fipsEnabled)}
                onCheckedChange={(checked) => {
                  if (isPqcGated && checked) {
                    openUpgradeGate({
                      intent: PostQuantumCertificatesUpgradeIntent,
                      paywallKey: "cert-manager.policy-algorithm"
                    });
                    return;
                  }
                  toggleAlgorithm(fieldName, key, selected, alg, Boolean(checked));
                }}
              />
              <label
                htmlFor={`${fieldName}-${alg}`}
                className="flex cursor-pointer items-center gap-2 text-sm text-foreground"
              >
                {getAlgorithmDisplayName(alg)}
                {isPqcGated && <Badge variant="info">企业版</Badge>}
                {isAlgorithmUnavailableInFips(alg, config.fipsEnabled) && (
                  <span className="text-xs text-muted">FIPS 模式下不可用</span>
                )}
              </label>
            </div>
          );
        })}
      </div>
    );

    useImperativeHandle(ref, () => ({
      goNext,
      submit
    }));

    return (
      <div className="flex min-w-0 flex-1 flex-col gap-y-2 overflow-y-auto px-8 py-6">
        {banner}
        <div className="mb-6">
          <h2 className="text-lg font-normal text-foreground">{currentStep.title}</h2>
          <p className="mt-1 text-sm text-muted">{currentStep.subtitle}</p>
        </div>

        {step === 0 && (
          <FieldGroup>
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel>
                    策略名称 <span className="text-danger">*</span>
                  </FieldLabel>
                  <FieldContent>
                    <Input
                      {...field}
                      placeholder="例如 tls-server"
                      suggestedValue={
                        !isEdit && watchedPreset !== POLICY_PRESET_IDS.CUSTOM ? watchedPreset : ""
                      }
                      isError={Boolean(error)}
                      autoComplete="off"
                      name="policy-name"
                    />
                    {nameDescription ? (
                      <FieldDescription>{nameDescription}</FieldDescription>
                    ) : null}
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="description"
              render={({ field, fieldState: { error } }) => (
                <Field>
                  <FieldLabel>描述</FieldLabel>
                  <FieldContent>
                    <TextArea
                      {...field}
                      value={field.value ?? ""}
                      placeholder="此策略强制执行的内容。"
                      rows={3}
                      isError={Boolean(error)}
                    />
                    <FieldError errors={[error]} />
                  </FieldContent>
                </Field>
              )}
            />
            <Controller
              control={control}
              name="preset"
              render={({ field }) => (
                <Field>
                  <FieldLabel>策略预设</FieldLabel>
                  <FieldContent>
                    <Select value={field.value} onValueChange={handlePresetChange}>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="选择预设" />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value={POLICY_PRESET_IDS.CUSTOM}>自定义</SelectItem>
                        {CERTIFICATE_POLICY_PRESETS.map((preset) => (
                          <SelectItem key={preset.id} value={preset.id}>
                            {preset.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldDescription>
                      应用预设以使用推荐基线填充每个步骤，然后根据您的需求逐一检查并调整。选择“自定义”以从头开始。
                    </FieldDescription>
                  </FieldContent>
                </Field>
              )}
            />
          </FieldGroup>
        )}

        {step === 1 && (
          <div className="space-y-8">
            <SectionToggle
              title="限制主体属性"
              description="仅允许您在此处配置的主题属性（CN、O、OU 等）。"
              enabled={restrictSubject}
              error={errors.subject}
              onChange={(enabled) => {
                setRestrictSubject(enabled);
                if (!enabled) setValue("attributes", []);
                clearError("subject");
                markCustomPreset();
              }}
            >
              <div className="space-y-4">
                {watchedAttributes.length === 0 && (
                  <p className="text-xs text-muted">
                    未配置属性。根据此策略颁发的证书不能包含任何使用者属性。关闭此选项以移除此限制。
                  </p>
                )}
                {watchedAttributes.map((attr, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <div key={`attr-${index}`}>
                    <div className="flex items-center gap-2">
                      <Select
                        value={attr.type}
                        onValueChange={(value) => {
                          const next = [...watchedAttributes];
                          next[index] = { ...attr, type: value as CertSubjectAttributeType };
                          setValue("attributes", next);
                          markCustomPreset();
                        }}
                      >
                        <SelectTrigger className="w-18 shrink-0" aria-label="属性类型">
                          {ATTRIBUTE_TYPE_ABBREVIATIONS[attr.type]}
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {SUBJECT_ATTRIBUTE_TYPE_OPTIONS.map((type) => (
                            <SelectItem key={type} value={type}>
                              {ATTRIBUTE_TYPE_LABELS[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={attr.include}
                        onValueChange={(value) => {
                          const next = [...watchedAttributes];
                          next[index] = {
                            ...attr,
                            include: value as (typeof SUBJECT_ATTRIBUTE_INCLUDE_OPTIONS)[number]
                          };
                          setValue("attributes", next);
                          markCustomPreset();
                        }}
                      >
                        <SelectTrigger className="w-24 shrink-0">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent position="popper">
                          {SUBJECT_ATTRIBUTE_INCLUDE_OPTIONS.map((type) => (
                            <SelectItem key={type} value={type}>
                              {SUBJECT_ATTRIBUTE_LABELS[type]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <InputGroup className="min-w-0 flex-1">
                        <InputGroupInput
                          placeholder={ATTRIBUTE_TYPE_PLACEHOLDERS[attr.type]}
                          value={attr.value?.[0] || ""}
                          onChange={(e) => {
                            const next = [...watchedAttributes];
                            next[index] = {
                              ...attr,
                              value: e.target.value.trim() ? [e.target.value.trim()] : []
                            };
                            setValue("attributes", next);
                            markCustomPreset();
                          }}
                        />
                        {attr.type === CertSubjectAttributeType.DOMAIN_COMPONENT && (
                          <InputGroupAddon align="inline-end">
                            <DomainComponentHelp
                              isDenyRule={attr.include === CertSubjectAttributeInclude.PROHIBIT}
                            />
                          </InputGroupAddon>
                        )}
                      </InputGroup>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        onClick={() => removeAttribute(index)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <AttributeRulePreview
                      type={attr.type}
                      include={attr.include}
                      value={attr.value?.[0] || ""}
                    />
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addAttribute}>
                  <Plus className="size-4" /> 添加属性
                </Button>
              </div>
            </SectionToggle>

            <SectionToggle
              title="限制主体备用名称"
              description="仅允许您在此处配置的 SAN 类型和值。"
              enabled={restrictSans}
              error={errors.sans}
              onChange={(enabled) => {
                setRestrictSans(enabled);
                if (!enabled) setValue("subjectAlternativeNames", []);
                clearError("sans");
                markCustomPreset();
              }}
            >
              <div className="space-y-3">
                {watchedSans.length === 0 && (
                  <p className="text-xs text-muted">
                    未配置 SAN。根据此策略颁发的证书不能包含任何使用者可选名称（SAN）。关闭此选项以移除此限制。
                  </p>
                )}
                {watchedSans.map((san, index) => (
                  // eslint-disable-next-line react/no-array-index-key
                  <div key={`san-${index}`} className="flex items-start gap-2">
                    <Select
                      value={san.type}
                      onValueChange={(value) => {
                        const next = [...watchedSans];
                        next[index] = {
                          ...san,
                          type: value as CertSubjectAlternativeNameType
                        };
                        setValue("subjectAlternativeNames", next);
                        markCustomPreset();
                      }}
                    >
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {SAN_TYPE_OPTIONS.map((type) => (
                          <SelectItem key={type} value={type}>
                            {SAN_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={san.include}
                      onValueChange={(value) => {
                        const next = [...watchedSans];
                        next[index] = {
                          ...san,
                          include: value as (typeof SAN_INCLUDE_OPTIONS)[number]
                        };
                        setValue("subjectAlternativeNames", next);
                        markCustomPreset();
                      }}
                    >
                      <SelectTrigger className="w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        {SAN_INCLUDE_OPTIONS.map((type) => (
                          <SelectItem key={type} value={type}>
                            {SAN_INCLUDE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <RequestReferenceCombobox
                      aria-label="SAN 值"
                      placeholder={SAN_TYPE_PLACEHOLDERS[san.type]}
                      referenceHint={describeCommonNameSanRule(san.type, san.include)}
                      value={san.value?.[0] || ""}
                      onChange={(value) => {
                        const next = [...watchedSans];
                        next[index] = { ...san, value: value ? [value] : [] };
                        setValue("subjectAlternativeNames", next);
                        markCustomPreset();
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeSan(index)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addSan}>
                  <Plus className="size-4" /> 添加 SAN
                </Button>
              </div>
            </SectionToggle>

            <div>
              <SectionToggle
                title="允许在公用名和 DNS SAN 中使用通配符"
                description="关闭时，即使规则允许，包含 * 的通用名称或 DNS SAN（例如 *.example.com）也会被拒绝。"
                enabled={watchedAllowWildcards}
                onChange={(enabled) => {
                  setValue("allowWildcardCertificates", enabled);
                  markCustomPreset();
                }}
              />
              {isEdit && policy.allowWildcardCertificates && !watchedAllowWildcards && (
                <Alert variant="warning" className="mt-3">
                  <TriangleAlertIcon />
                  <AlertDescription>
                    保存后，此策略将拒绝依赖通配符默认公用名或 DNS SAN 的请求、保留通配符名称的续期请求，以及仍在等待审批的通配符请求。续期被拒绝的通配符证书将停止自动续期，即使之后重新开启此选项也不会恢复，直到您手动续期为止。
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-8">
            <SectionToggle
              title="限制签名算法"
              description="仅允许您选择的签名算法。"
              enabled={restrictSignature}
              error={errors.signature}
              onChange={(enabled) => {
                setRestrictSignature(enabled);
                if (!enabled) setValue("signatureAlgorithm", { allowedAlgorithms: [] });
                clearError("signature");
                markCustomPreset();
              }}
            >
              {renderAlgorithmGrid(
                SIGNATURE_ALGORITHMS,
                watchedSignatureAlgs,
                "signatureAlgorithm",
                "allowedAlgorithms"
              )}
            </SectionToggle>

            <SectionToggle
              title="限制密钥算法"
              description="仅允许您选择的密钥算法。"
              enabled={restrictKeyAlg}
              error={errors.keyAlgorithm}
              onChange={(enabled) => {
                setRestrictKeyAlg(enabled);
                if (!enabled) setValue("keyAlgorithm", { allowedKeyTypes: [] });
                clearError("keyAlgorithm");
                clearError("keyUsages");
                markCustomPreset();
              }}
            >
              {renderAlgorithmGrid(
                KEY_ALGORITHMS,
                watchedKeyAlgs,
                "keyAlgorithm",
                "allowedKeyTypes"
              )}
            </SectionToggle>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-8">
            <SectionToggle
              title="限制密钥用法"
              description="强制要求、允许或拒绝单个密钥用法。"
              enabled={restrictKeyUsages}
              error={errors.keyUsages}
              onChange={(enabled) => {
                setRestrictKeyUsages(enabled);
                if (!enabled) setValue("keyUsages", { requiredUsages: [], optionalUsages: [] });
                clearError("keyUsages");
                markCustomPreset();
              }}
            >
              {renderUsageGrid(
                KEY_USAGE_OPTIONS,
                keyUsagePolicyOf as (u: never) => UsagePolicy,
                setKeyUsagePolicy as (u: never, p: UsagePolicy) => void,
                formatKeyUsage as (u: never) => string
              )}
            </SectionToggle>

            <SectionToggle
              title="限制扩展密钥用法"
              description="强制要求、允许或拒绝单个增强型密钥用法。"
              enabled={restrictExtendedKeyUsages}
              error={errors.extendedKeyUsages}
              onChange={(enabled) => {
                setRestrictExtendedKeyUsages(enabled);
                if (!enabled)
                  setValue("extendedKeyUsages", { requiredUsages: [], optionalUsages: [] });
                clearError("extendedKeyUsages");
                markCustomPreset();
              }}
            >
              {renderUsageGrid(
                EXTENDED_KEY_USAGE_OPTIONS,
                extendedKeyUsagePolicyOf as (u: never) => UsagePolicy,
                setExtendedKeyUsagePolicy as (u: never, p: UsagePolicy) => void,
                formatExtendedKeyUsage as (u: never) => string
              )}
            </SectionToggle>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-8">
            <SectionToggle
              title="限制自定义扩展"
              description="证书仅可携带此处列出的 OID，且每项均须符合其对应规则。"
              enabled={restrictCustomExtensions}
              error={errors.customExtensions}
              onChange={(enabled) => {
                setRestrictCustomExtensions(enabled);
                if (!enabled) setValue("customExtensions", []);
                clearError("customExtensions");
                markCustomPreset();
              }}
            >
              {watchedCustomExtensions.length === 0 ? (
                <p className="mb-4 text-sm text-muted">
                  未配置自定义扩展。根据此策略颁发的证书不能包含任何自定义扩展。关闭此选项以允许配置文件声明的任何自定义扩展。
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>
                        <TableHeadLabel>扩展</TableHeadLabel>
                      </TableHead>
                      <TableHead>
                        <TableHeadLabel>规则</TableHeadLabel>
                      </TableHead>
                      <TableHead>
                        <TableHeadLabel>严重程度</TableHeadLabel>
                      </TableHead>
                      <TableHead>
                        <TableHeadLabel>值模式</TableHeadLabel>
                      </TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {watchedCustomExtensions.map((extension, index) => (
                      // eslint-disable-next-line react/no-array-index-key
                      <TableRow key={`${extension.oid}-${extension.include}-${index}`}>
                        <TableCell>
                          <p>{customExtensionLabelFor(extension.oid, extension.label)}</p>
                          <p className="font-mono text-xs text-muted">{extension.oid}</p>
                        </TableCell>
                        <TableCell>{CUSTOM_EXTENSION_INCLUDE_LABELS[extension.include]}</TableCell>
                        <TableCell>
                          {CUSTOM_EXTENSION_CRITICALITY_LABELS[extension.critical || ""]}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{extension.value}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <IconButton
                              type="button"
                              variant="ghost"
                              aria-label={`编辑 ${extension.oid}`}
                              onClick={() => {
                                setEditingCustomExtensionIndex(index);
                                setIsCustomExtensionDialogOpen(true);
                              }}
                            >
                              <PencilIcon className="size-4" />
                            </IconButton>
                            <IconButton
                              type="button"
                              variant="ghost"
                              aria-label={`移除 ${extension.oid}`}
                              onClick={() => removeCustomExtension(index)}
                            >
                              <Trash2 className="size-4" />
                            </IconButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              <Button
                type="button"
                className="mt-3"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingCustomExtensionIndex(null);
                  setIsCustomExtensionDialogOpen(true);
                }}
              >
                <Plus className="mr-1 size-4" />
                添加扩展规则
              </Button>

              <CustomExtensionRuleDialog
                isOpen={isCustomExtensionDialogOpen}
                onOpenChange={(open) => {
                  setIsCustomExtensionDialogOpen(open);
                  if (!open) setEditingCustomExtensionIndex(null);
                }}
                initialRule={
                  editingCustomExtensionIndex === null
                    ? null
                    : (() => {
                        const row = watchedCustomExtensions[editingCustomExtensionIndex];
                        return {
                          oid: row.oid,
                          label: row.label ?? "",
                          include: row.include,
                          critical: row.critical ?? "",
                          value: row.value
                        };
                      })()
                }
                onConfirm={(rule) => {
                  if (editingCustomExtensionIndex === null) {
                    setValue("customExtensions", [...watchedCustomExtensions, rule]);
                  } else {
                    const next = [...watchedCustomExtensions];
                    next[editingCustomExtensionIndex] = rule;
                    setValue("customExtensions", next);
                  }
                  setEditingCustomExtensionIndex(null);
                  clearError("customExtensions");
                  markCustomPreset();
                }}
              />
            </SectionToggle>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-8">
            <SectionToggle
              title="设置最长有效期"
              description="限制已签发证书的最长有效期限。"
              enabled={restrictValidity}
              onChange={(enabled) => {
                setRestrictValidity(enabled);
                markCustomPreset();
              }}
            >
              <div className="flex items-end gap-3">
                <Controller
                  control={control}
                  name="validity.maxDuration.value"
                  render={({ field, fieldState: { error } }) => (
                    <DurationInput field={field} error={error} onCustomPreset={markCustomPreset} />
                  )}
                />
                <Controller
                  control={control}
                  name="validity.maxDuration.unit"
                  render={({ field }) => (
                    <Field className="flex-1">
                      <FieldLabel>单位</FieldLabel>
                      <FieldContent>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            markCustomPreset();
                          }}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent position="popper">
                            <SelectItem value={CertDurationUnit.HOURS}>小时</SelectItem>
                            <SelectItem value={CertDurationUnit.DAYS}>天</SelectItem>
                            <SelectItem value={CertDurationUnit.MONTHS}>月</SelectItem>
                            <SelectItem value={CertDurationUnit.YEARS}>年</SelectItem>
                          </SelectContent>
                        </Select>
                      </FieldContent>
                    </Field>
                  )}
                />
              </div>
            </SectionToggle>

            <SectionToggle
              title="配置基本约束"
              description="控制所签发的证书是否可作为 CA。关闭则允许任何类型。"
              enabled={configureBasicConstraints}
              onChange={(enabled) => {
                setConfigureBasicConstraints(enabled);
                markCustomPreset();
              }}
            >
              <div className="space-y-4">
                <Controller
                  control={control}
                  name="basicConstraints.isCA"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel>CA 证书 (isCA)</FieldLabel>
                      <FieldContent>
                        <Select
                          value={field.value}
                          onValueChange={(value) => {
                            field.onChange(value);
                            if (value === CertPolicyState.DENIED) {
                              setValue("basicConstraints.maxPathLength", undefined);
                            }
                            markCustomPreset();
                          }}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent position="popper">
                            <SelectItem value={CertPolicyState.DENIED}>拒绝</SelectItem>
                            <SelectItem value={CertPolicyState.ALLOWED}>允许</SelectItem>
                            <SelectItem value={CertPolicyState.REQUIRED}>要求</SelectItem>
                          </SelectContent>
                        </Select>
                      </FieldContent>
                    </Field>
                  )}
                />
                {watchedIsCAPolicy !== CertPolicyState.DENIED && (
                  <Controller
                    control={control}
                    name="basicConstraints.maxPathLength"
                    render={({ field }) => (
                      <Field>
                        <FieldLabel>最大路径长度</FieldLabel>
                        <FieldContent>
                          <Input
                            type="number"
                            min={0}
                            placeholder="无限制请留空"
                            value={field.value ?? ""}
                            onChange={(e) => {
                              field.onChange(
                                e.target.value === "" ? null : parseInt(e.target.value, 10)
                              );
                              markCustomPreset();
                            }}
                          />
                          <FieldDescription>
                            此证书下允许存在多少级子 CA。
                          </FieldDescription>
                        </FieldContent>
                      </Field>
                    )}
                  />
                )}
              </div>
            </SectionToggle>
          </div>
        )}
        {upgradeGate}
      </div>
    );
  }
);

CertificatePolicyWizard.displayName = "CertificatePolicyWizard";

export const CreatePolicyModal = ({
  isOpen,
  onClose,
  policy,
  mode = "create",
  onComplete
}: Props) => {
  const [step, setStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wizardRef = useRef<CertificatePolicyWizardHandle>(null);

  const isEdit = mode === "edit" && policy;
  const currentStep = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const goBack = () => {
    if (step > 0) setStep(step - 1);
  };

  const goNext = () => wizardRef.current?.goNext();

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      await wizardRef.current?.submit();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          setStep(0);
        }
        onClose();
      }}
    >
      <SheetContent className="flex h-full max-h-full flex-col gap-y-0 p-0 sm:max-w-[1260px]">
        <SheetHeader className="border-b border-border">
          <SheetTitle>
            <div className="flex w-full items-start gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-md bg-project/10 text-project">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-x-2 text-foreground">
                  {isEdit ? "编辑证书策略" : "创建证书策略"}
                  <DocumentationLinkBadge href={PkiDocsUrls.settings.policies} />
                </div>
                <p className="text-sm leading-4 text-muted">
                  {isEdit
                    ? `更新 ${policy?.name} 的配置`
                    : "定义完整的证书策略、校验规则和约束条件"}
                </p>
              </div>
            </div>
          </SheetTitle>
        </SheetHeader>

        <form onSubmit={(e) => e.preventDefault()} className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <aside className="flex w-60 shrink-0 flex-col border-r border-border px-5 py-6">
              <p className="mb-5 text-[11px] font-medium tracking-wider text-muted uppercase">
                设置步骤
              </p>
              <Stepper
                activeStep={step}
                orientation="vertical"
                onStepChange={(i) => {
                  if (isEdit || i < step) setStep(i);
                }}
                nonLinear={Boolean(isEdit)}
              >
                <StepperList>
                  {STEPS.map((s, i) => (
                    <StepperStep
                      key={s.name}
                      index={i}
                      title={s.name}
                      description={s.shortDescription}
                    />
                  ))}
                </StepperList>
              </Stepper>
            </aside>

            <CertificatePolicyWizard
              ref={wizardRef}
              policy={policy}
              mode={mode}
              onComplete={onComplete}
              onFinish={onClose}
              step={step}
              onStepChange={setStep}
            />

            <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-border px-6 py-6 lg:flex">
              <div className="mb-auto">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium tracking-wider text-muted uppercase">
                    步骤 {step + 1} · {currentStep.rightLabel}
                  </p>
                  <DocumentationLinkBadge href={PkiDocsUrls.settings.policies} />
                </div>
                <p className="mt-4 text-sm font-semibold text-foreground">此步骤的作用</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {currentStep.rightDescription}
                </p>
              </div>
            </aside>
          </div>

          <SheetFooter className="shrink-0 items-center justify-between border-t">
            <span className="text-xs text-muted" />
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted">
                步骤 {step + 1} 共 {STEPS.length}
              </span>
              {step > 0 && (
                <Button type="button" variant="outline" onClick={goBack}>
                  返回
                </Button>
              )}
              {isLast ? (
                <Button
                  key="submit-cta"
                  type="button"
                  variant="project"
                  isPending={isSubmitting}
                  isDisabled={isSubmitting}
                  onClick={handleSubmit}
                >
                  {isEdit ? "保存更改" : "创建策略"}
                </Button>
              ) : (
                <Button key="continue-cta" type="button" variant="project" onClick={goNext}>
                  继续
                </Button>
              )}
            </div>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};
