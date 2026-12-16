import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "@tanstack/react-router";
import { RefreshCw, TriangleAlertIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
  RadioGroup,
  RadioGroupItem,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useOrganization, useProject } from "@app/context";
import {
  CertSubjectAlternativeNameType,
  CertSubjectAttributeType
} from "@app/helpers/certificateConstants";
import { buildPolicyRules, withRequiredRows } from "@app/helpers/certificatePolicyGuidance";
import {
  buildRenewalFormDefaults,
  buildRenewalRequestAttributes,
  capTtlToDays,
  getRemovedCertificateNames,
  getRemovedCertificateNamesFromCsr,
  unionUsageOptions
} from "@app/helpers/certificateRenewalUtils";
import { isExternalTemplateCa, rowErrorsOf } from "@app/helpers/certificateUtils";
import { useRenewCertificate } from "@app/hooks/api";
import { CaType } from "@app/hooks/api/ca";
import { caSupportsCapability } from "@app/hooks/api/ca/constants";
import { CaCapability } from "@app/hooks/api/ca/enums";
import { useGetCertificatePolicyById } from "@app/hooks/api/certificatePolicies";
import { IssuerType, useGetCertificateProfileById } from "@app/hooks/api/certificateProfiles";
import { TProfileCustomExtension } from "@app/hooks/api/certificateProfiles/types";
import {
  certKeyAlgorithms,
  EXTENDED_KEY_USAGES_OPTIONS,
  getSignatureIncompatibilityReason,
  KEY_USAGES_OPTIONS,
  SIGNATURE_ALGORITHMS_OPTIONS
} from "@app/hooks/api/certificates/constants";
import {
  CertificateIssuerKind,
  CertificateRenewalKeySource,
  CertificateRequestStatus
} from "@app/hooks/api/certificates/enums";
import {
  useGetCertificateById,
  useGetCertificateRenewalPreview
} from "@app/hooks/api/certificates/queries";
import {
  DEFAULT_TEMPLATE_CONSTRAINTS,
  deriveTemplateConstraints,
  useCertificatePolicyOptions
} from "@app/hooks/useCertificatePolicy";
import { UsePopUpState } from "@app/hooks/usePopUp";
import { useWizardSteps } from "@app/hooks/useWizardSteps";
import { PkiDocsUrls } from "@app/pages/cert-manager/pki-docs-urls";

import { AlgorithmSelectors } from "./AlgorithmSelectors";
import { BasicConstraintsField } from "./BasicConstraintsField";
import { CertificateWizardSheet, WizardStep } from "./CertificateWizardSheet";
import { IssuerModifiedNotice } from "./IssuerModifiedNotice";
import { KeyUsageSection } from "./KeyUsageSection";
import { RequestCustomExtensionsField } from "./RequestCustomExtensionsField";
import { SubjectAltNamesField } from "./SubjectAltNamesField";
import { SubjectAttributesField } from "./SubjectAttributesField";
import { usePolicyGuidance } from "./usePolicyGuidance";
import { ValidityField } from "./ValidityField";

const formSchema = z
  .object({
    keySource: z.nativeEnum(CertificateRenewalKeySource),
    reissue: z.boolean().default(false),
    csr: z.string().trim().optional(),
    ttl: z.string().trim().min(1, "TTL 为必填项"),
    subjectAttributes: z
      .array(
        z.object({
          type: z.nativeEnum(CertSubjectAttributeType),
          value: z.string().trim().min(1, "值为必填项")
        })
      )
      .default([]),
    subjectAltNames: z
      .array(
        z.object({
          type: z.nativeEnum(CertSubjectAlternativeNameType),
          value: z.string().trim().min(1, "值为必填项")
        })
      )
      .default([]),
    basicConstraints: z
      .object({
        isCA: z.boolean().default(false),
        pathLength: z.number().min(0).nullable().optional()
      })
      .default({ isCA: false }),
    signatureAlgorithm: z.string().optional(),
    keyAlgorithm: z.string().optional(),
    keyUsages: z.record(z.boolean().optional()).default({}),
    extendedKeyUsages: z.record(z.boolean().optional()).default({}),
    customExtensions: z
      .array(
        z.object({ oid: z.string().trim(), value: z.string(), critical: z.boolean().optional() })
      )
      .default([]),
    renewsFromStoredCsr: z.boolean().default(false)
  })
  .superRefine((data, ctx) => {
    if (data.keySource === CertificateRenewalKeySource.Csr && !data.csr) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["csr"],
        message: "A certificate signing request is required"
      });
    }
    if (data.keySource !== CertificateRenewalKeySource.Csr && !data.renewsFromStoredCsr) {
      if (!data.signatureAlgorithm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["signatureAlgorithm"],
          message: "Signature algorithm is required"
        });
      }
      if (data.keySource === CertificateRenewalKeySource.New && !data.keyAlgorithm) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["keyAlgorithm"],
          message: "Key algorithm is required"
        });
      }
    }
  });

const externalTemplateFormSchema = formSchema.innerType().omit({ ttl: true }).extend({
  ttl: z.string().trim().optional()
});

export type RenewalFormData = z.infer<typeof formSchema>;

type RenewalStepKey = "setup" | "csr" | "storedCsr" | "subject" | "options" | "extensions";

const NO_RENEWAL_DECLARATIONS: TProfileCustomExtension[] = [];

const STEP_META: Record<RenewalStepKey, WizardStep> = {
  setup: {
    name: "Renewal Setup",
    shortDescription: "Key pair",
    subtitle: "选择此次续期如何处理密钥对。",
    rightDescription:
      "Decide whether the renewed certificate reuses the existing key pair or generates a new one. The key algorithm is fixed whenever the key is reused."
  },
  csr: {
    name: "Signing Request",
    shortDescription: "CSR and validity",
    subtitle: "请提供此次续期的 CSR 并设置有效期。",
    rightDescription:
      "The subject and key are taken from the CSR you provide, so there are no separate subject or key usage fields. Validity is set here, and custom extensions on the next step."
  },
  storedCsr: {
    name: "Validity",
    shortDescription: "Validity",
    subtitle: "设置此次续期的有效期。",
    rightDescription:
      "This renewal reuses the signing request Infisical holds for the certificate's key, so the subject, names, and key come from that request and can't be changed here. Validity is set here, and custom extensions on the next step."
  },
  subject: {
    name: "Subject",
    shortDescription: "Names and SANs",
    subtitle: "以下内容已从当前证书复制。仅修改需要变更的部分。",
    rightDescription:
      "Subject attributes and alternative names identify the certificate. They start as a copy of the current certificate, and the profile's policy still constrains what they may contain."
  },
  options: {
    name: "Options",
    shortDescription: "Validity and key usage",
    title: "证书选项",
    subtitle: "在配置文件策略范围内设置有效期、算法和密钥用途。",
    rightDescription:
      "Profile defaults are not applied on renewal. Every value here starts as a copy of the current certificate and is validated against the profile's policy at issuance."
  },
  extensions: {
    name: "Custom Extensions",
    shortDescription: "Extension values",
    subtitle: "以下内容已从当前证书复制。仅修改需要变更的部分。",
    rightDescription:
      "Custom extensions start as a copy of the current certificate, and the profile's policy still constrains which object identifiers are permitted and what values they may take."
  }
};

const REPLAYED_STEP_COPY: Partial<Record<RenewalStepKey, Partial<WizardStep>>> = {
  subject: {
    subtitle: "以下内容已从原始请求复制。仅修改需要变更的部分。",
    rightDescription:
      "Subject attributes and alternative names identify the certificate. They start as a copy of the request that produced it, so anything the authority added on its own is called out below rather than repeated here."
  },
  options: {
    rightDescription:
      "Every value here starts as a copy of the request that produced this certificate, including any profile defaults it recorded, and is validated against the profile's policy at issuance."
  },
  extensions: {
    subtitle: "以下内容已从原始请求复制。仅修改需要变更的部分。",
    rightDescription:
      "Custom extensions start as a copy of the request that produced this certificate, and the profile's policy still constrains which object identifiers are permitted and what values they may take."
  }
};

const EXTERNAL_TEMPLATE_OPTIONS_STEP: WizardStep = {
  ...STEP_META.options,
  shortDescription: "Key algorithm",
  subtitle: "选择续期证书的密钥算法。",
  rightDescription:
    "The issuing certificate authority takes validity, key usages, extended key usages and basic constraints from its own certificate template, so they cannot be set here."
};

const EXTERNAL_TEMPLATE_CSR_STEP: WizardStep = {
  ...STEP_META.csr,
  shortDescription: "CSR",
  subtitle: "请提供此次续期的 CSR。",
  rightDescription:
    "The subject and key are taken from the CSR you provide. The issuing certificate authority takes validity from its own certificate template, so it cannot be set here."
};

const EXTERNAL_TEMPLATE_STEP_META: Partial<Record<RenewalStepKey, WizardStep>> = {
  options: EXTERNAL_TEMPLATE_OPTIONS_STEP,
  csr: EXTERNAL_TEMPLATE_CSR_STEP
};

const REISSUE_STEP_COPY: Partial<Record<RenewalStepKey, Partial<WizardStep>>> = {
  setup: {
    shortDescription: "Order and key pair",
    subtitle: "选择 DigiCert 订单和密钥对。",
    rightDescription: "Reissuing puts the new certificate on the same DigiCert order."
  },
  csr: {
    shortDescription: "CSR",
    subtitle: "请提供此次重新签发的 CSR。",
    rightDescription:
      "The subject and key are taken from the CSR you provide, so there are no separate subject or key usage fields."
  },
  options: {
    shortDescription: "Algorithms and key usage",
    subtitle: "在配置文件的策略内设置算法和密钥用途。"
  }
};

type TChoiceOption<T extends string> = {
  value: T;
  label: string;
  description: string;
  isDisabled?: boolean;
  disabledReason?: string;
};

const ChoiceCards = <T extends string>({
  label,
  idPrefix,
  value,
  onChange,
  options
}: {
  label: string;
  idPrefix: string;
  value: T;
  onChange: (value: T) => void;
  options: TChoiceOption<T>[];
}) => {
  const [openReasonFor, setOpenReasonFor] = useState<T | null>(null);

  return (
    <Field>
      <FieldLabel>{label}</FieldLabel>
      <FieldContent>
        <RadioGroup value={value} onValueChange={(next) => onChange(next as T)} className="gap-2">
          {options.map((option) => {
            const card = (
              <FieldLabel
                key={option.value}
                htmlFor={`${idPrefix}-${option.value}`}
                variant="project"
              >
                <Field orientation="horizontal" className="items-center gap-3">
                  <div className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-medium text-foreground">{option.label}</p>
                    <p className="text-xs text-muted">
                      {option.isDisabled
                        ? "不适用于此证书。"
                        : option.description}
                    </p>
                  </div>
                  {option.isDisabled && (
                    <span id={`${idPrefix}-${option.value}-reason`} className="sr-only">
                      {option.disabledReason}
                    </span>
                  )}
                  <RadioGroupItem
                    id={`${idPrefix}-${option.value}`}
                    value={option.value}
                    disabled={option.isDisabled}
                    aria-describedby={
                      option.isDisabled ? `${idPrefix}-${option.value}-reason` : undefined
                    }
                    className="sr-only"
                  />
                </Field>
              </FieldLabel>
            );
            if (!option.isDisabled) return card;
            return (
              <Tooltip
                key={option.value}
                open={openReasonFor === option.value}
                onOpenChange={(isReasonOpen) =>
                  setOpenReasonFor(isReasonOpen ? option.value : null)
                }
              >
                <TooltipTrigger
                  asChild
                  onClick={(event) => {
                    // Radix closes a tooltip on click and never opens one on tap.
                    event.preventDefault();
                    setOpenReasonFor(option.value);
                  }}
                >
                  {/* The disabled radio drops pointer events and focus, so the wrapper carries the hover and focus. */}
                  {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
                  <span tabIndex={0} className="block">
                    {card}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-80">
                  {option.disabledReason}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </RadioGroup>
      </FieldContent>
    </Field>
  );
};

const REISSUE_MAX_VALIDITY_DAYS = 199;

const REISSUE_VALIDITY_DESCRIPTION = `Same as the current certificate, up to ${REISSUE_MAX_VALIDITY_DAYS} days. DigiCert also caps it at the end of the order.`;

enum DigiCertOrderChoice {
  NewOrder = "new-order",
  Reissue = "reissue"
}

const STEP_FIELDS: Record<RenewalStepKey, string[]> = {
  setup: ["keySource"],
  csr: ["csr", "ttl"],
  storedCsr: ["ttl"],
  subject: ["subjectAttributes", "subjectAltNames"],
  options: [
    "ttl",
    "signatureAlgorithm",
    "keyAlgorithm",
    "keyUsages",
    "extendedKeyUsages",
    "basicConstraints"
  ],
  extensions: ["customExtensions"]
};

type Props = {
  popUp: UsePopUpState<["renewCertificate"]>;
  applicationName?: string;
  handlePopUpToggle: (
    popUpName: keyof UsePopUpState<["renewCertificate"]>,
    state?: boolean
  ) => void;
};

const SUBJECT_ISSUER_FIELDS = new Set([
  "commonName",
  "organization",
  "organizationalUnit",
  "country",
  "state",
  "locality",
  "domainComponents",
  "altNames"
]);

const NameRemovalWarning = ({ names }: { names: string[] }) => (
  <Alert variant="warning">
    <TriangleAlertIcon />
    <AlertTitle>DigiCert 将吊销当前证书</AlertTitle>
    <AlertDescription>
      此次重新签发将移除 {names.join(", ")}。新证书签发后，DigiCert 将在 72 小时内吊销当前证书以及此订单上任何较早的重签和副本证书。
    </AlertDescription>
  </Alert>
);

export const CertificateRenewalModal = ({ popUp, applicationName, handlePopUpToggle }: Props) => {
  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const navigate = useNavigate();

  const isOpen = Boolean(popUp?.renewCertificate?.isOpen);
  const { certificateId, canRevoke = true } =
    (popUp?.renewCertificate?.data as { certificateId?: string; canRevoke?: boolean }) ?? {};

  const { data: certificateData } = useGetCertificateById(
    isOpen && certificateId ? certificateId : ""
  );
  const certificate = certificateData?.certificate;

  const { data: renewalPreview, isPending: isRenewalPreviewPending } =
    useGetCertificateRenewalPreview(isOpen && certificateId ? certificateId : "");
  const hasOriginatingRequest = renewalPreview?.hasOriginatingRequest ?? false;
  const issuerModifiedFields = renewalPreview?.issuerModifiedFields ?? [];

  const { data: profile } = useGetCertificateProfileById({
    profileId: certificate?.profileId ?? ""
  });
  const { data: policyData } = useGetCertificatePolicyById({
    policyId: profile?.certificatePolicyId ?? "",
    applicationId: certificate?.applicationId ?? undefined
  });

  const isExternalTemplateProfile = isExternalTemplateCa(
    profile?.certificateAuthority?.externalType
  );
  const caSupportsCustomExtensions = caSupportsCapability(
    (profile?.certificateAuthority?.externalType as CaType | undefined) ?? CaType.INTERNAL,
    CaCapability.CUSTOM_EXTENSIONS
  );
  const isExternalTemplateProfileRef = useRef(false);
  isExternalTemplateProfileRef.current = isExternalTemplateProfile;

  const constraints = useMemo(
    () => (policyData ? deriveTemplateConstraints(policyData) : DEFAULT_TEMPLATE_CONSTRAINTS),
    [policyData]
  );

  const isPolicyResolved =
    Boolean(policyData) || (Boolean(profile) && !profile?.certificatePolicyId);
  const {
    filteredKeyUsages,
    filteredExtendedKeyUsages,
    availableSignatureAlgorithms,
    availableKeyAlgorithms
  } = useCertificatePolicyOptions(constraints);

  const { mutateAsync: renewCertificate } = useRenewCertificate();

  const {
    control,
    handleSubmit,
    reset,
    watch,
    getValues,
    setValue,
    trigger,
    clearErrors,
    formState,
    formState: { isSubmitting }
  } = useForm<RenewalFormData>({
    resolver: (values, context, options) =>
      zodResolver(isExternalTemplateProfileRef.current ? externalTemplateFormSchema : formSchema)(
        values,
        context,
        options
      ),
    defaultValues: {
      keySource: CertificateRenewalKeySource.New,
      reissue: false,
      ttl: "",
      subjectAttributes: [],
      subjectAltNames: [],
      basicConstraints: { isCA: false },
      keyUsages: {},
      extendedKeyUsages: {},
      customExtensions: [],
      renewsFromStoredCsr: false
    }
  });

  const keySource = watch("keySource");
  const isReissueAvailable =
    certificate?.externalMetadata?.type === CaType.DIGICERT &&
    caSupportsCapability(
      (profile?.certificateAuthority?.externalType as CaType | undefined) ?? CaType.INTERNAL,
      CaCapability.REISSUE_CERTIFICATES
    );
  const isReissuing = isReissueAvailable && watch("reissue");
  const getReissueRemovedNames = () => {
    if (!isReissuing || !certificate) return [];
    if (keySource === CertificateRenewalKeySource.Csr) {
      return getRemovedCertificateNamesFromCsr({ certificate, csr: watch("csr") });
    }
    return getRemovedCertificateNames({
      certificate,
      formData: {
        subjectAttributes: watch("subjectAttributes"),
        subjectAltNames: watch("subjectAltNames")
      },
      constraints
    });
  };
  const removedNames = getReissueRemovedNames();
  const nameRemovalError =
    removedNames.length && !canRevoke
      ? "Removing or changing a name on a reissue revokes the current certificate, and you don't have permission to revoke it."
      : undefined;
  const [pendingNameRemovalRenewal, setPendingNameRemovalRenewal] =
    useState<RenewalFormData | null>(null);
  const [isConfirmingNameRemoval, setIsConfirmingNameRemoval] = useState(false);
  const watchedIsCA = watch("basicConstraints.isCA") || false;
  const sanTypesInForm = (watch("subjectAltNames") ?? []).map((san) => san.type).join(",");
  const watchedKeyUsages = Object.keys(watch("keyUsages") ?? {})
    .sort()
    .join(",");
  const watchedExtendedKeyUsages = Object.keys(watch("extendedKeyUsages") ?? {})
    .sort()
    .join(",");
  const subjectTypesInForm = (watch("subjectAttributes") ?? []).map((attr) => attr.type).join(",");

  const selectableSanTypes = useMemo(
    () =>
      Array.from(
        new Set([
          ...constraints.allowedSanTypes,
          ...(sanTypesInForm ? (sanTypesInForm.split(",") as CertSubjectAlternativeNameType[]) : [])
        ])
      ),
    [constraints.allowedSanTypes, sanTypesInForm]
  );

  // Same reason as the SAN types above: a certificate can carry a usage its policy no longer allows.
  // Rendering it keeps it visible and unsettable, instead of submitting a checkbox nobody can see.
  const selectableKeyUsages = useMemo(
    () => unionUsageOptions(filteredKeyUsages, KEY_USAGES_OPTIONS, watchedKeyUsages),
    [filteredKeyUsages, watchedKeyUsages]
  );
  const selectableExtendedKeyUsages = useMemo(
    () =>
      unionUsageOptions(
        filteredExtendedKeyUsages,
        EXTENDED_KEY_USAGES_OPTIONS,
        watchedExtendedKeyUsages
      ),
    [filteredExtendedKeyUsages, watchedExtendedKeyUsages]
  );

  const watchedKeyAlgorithm = watch("keyAlgorithm");
  const watchedSignatureAlgorithm = watch("signatureAlgorithm");
  const selectableKeyAlgorithms = useMemo(
    () => unionUsageOptions(availableKeyAlgorithms, certKeyAlgorithms, watchedKeyAlgorithm ?? ""),
    [availableKeyAlgorithms, watchedKeyAlgorithm]
  );
  const selectableSignatureAlgorithms = useMemo(
    () =>
      unionUsageOptions(
        availableSignatureAlgorithms,
        SIGNATURE_ALGORITHMS_OPTIONS,
        watchedSignatureAlgorithm ?? ""
      ),
    [availableSignatureAlgorithms, watchedSignatureAlgorithm]
  );

  const caKeyAlgorithm = profile?.certificateAuthority?.keyAlgorithm;

  // The form seeds this from the existing certificate, which the same fixed CA signed, so a mismatch
  // should be unreachable. Kept as a guard because the seeded value is submitted untouched by default,
  // and the field asking again beats posting one the CA is guaranteed to reject.
  useEffect(() => {
    if (!isOpen || !watchedSignatureAlgorithm) return;
    if (
      getSignatureIncompatibilityReason(
        watchedSignatureAlgorithm,
        caKeyAlgorithm,
        watchedKeyAlgorithm
      )
    ) {
      setValue("signatureAlgorithm", "");
    }
  }, [isOpen, watchedSignatureAlgorithm, caKeyAlgorithm, watchedKeyAlgorithm, setValue]);

  const selectableSubjectAttributeTypes = useMemo(
    () =>
      Array.from(
        new Set([
          ...constraints.allowedSubjectAttributeTypes,
          ...(subjectTypesInForm
            ? (subjectTypesInForm.split(",") as CertSubjectAttributeType[])
            : [])
        ])
      ),
    [constraints.allowedSubjectAttributeTypes, subjectTypesInForm]
  );

  const isSelfSigned = certificate
    ? (profile?.issuerType ?? (certificate.caId ? IssuerType.CA : IssuerType.SELF_SIGNED)) ===
      IssuerType.SELF_SIGNED
    : false;
  const isIssuedByAcm = profile?.certificateAuthority?.externalType === CaType.AWS_ACM_PUBLIC_CA;
  const isKeyless = certificate?.hasPrivateKey === false;
  const cannotRenewFromCsr =
    certificate?.canRenewFromCsr === undefined
      ? renewalPreview?.hasOriginatingCsr === false
      : !certificate.canRenewFromCsr;
  let reuseRefusalReason: string | undefined;
  if (isSelfSigned && isKeyless) {
    reuseRefusalReason =
      "Infisical does not hold this certificate's private key, which is what signs a self-signed certificate.";
  } else if (isIssuedByAcm) {
    reuseRefusalReason =
      "AWS Certificate Manager can't issue from a signing request, so it can't reuse a key pair. Generate a new key pair.";
  } else if (!isSelfSigned && isKeyless && cannotRenewFromCsr) {
    reuseRefusalReason =
      "Infisical holds neither this certificate's private key nor a signing request it can renew from. Generate a new key pair, or use a CSR generated from the existing key.";
  } else if (
    !isSelfSigned &&
    certificate?.caType === CertificateIssuerKind.External &&
    !isKeyless
  ) {
    reuseRefusalReason =
      "This certificate authority can reuse a key pair only from a signing request, not from a private key Infisical holds. Generate a new key pair, or export the private key and use a CSR generated from it.";
  }
  let csrRefusalReason: string | undefined;
  if (isSelfSigned) {
    csrRefusalReason =
      "A self-signed certificate is signed by its own private key, which a signing request does not carry.";
  } else if (isIssuedByAcm) {
    csrRefusalReason = "AWS Certificate Manager can't issue from a signing request.";
  }
  const isReuseAllowed = !reuseRefusalReason;
  const isCsrAllowed = !csrRefusalReason;

  useEffect(() => {
    const isRefused =
      (keySource === CertificateRenewalKeySource.Reuse && !isReuseAllowed) ||
      (keySource === CertificateRenewalKeySource.Csr && !isCsrAllowed);
    if (isRefused) setValue("keySource", CertificateRenewalKeySource.New);
  }, [keySource, isReuseAllowed, isCsrAllowed, setValue]);

  // Without the private key, Reuse renews from the stored CSR exactly like "Use a CSR", so the CSR fixes
  // the subject, names, key usages and algorithms, and only validity and extensions can be set.
  const renewsFromStoredCsr = keySource === CertificateRenewalKeySource.Reuse && isKeyless;
  useEffect(() => {
    setValue("renewsFromStoredCsr", renewsFromStoredCsr);
  }, [renewsFromStoredCsr, setValue]);

  const showCustomExtensions =
    policyData?.customExtensions?.length !== 0 && caSupportsCustomExtensions;

  const stepKeys = useMemo<RenewalStepKey[]>(() => {
    if (keySource === CertificateRenewalKeySource.Csr) {
      return showCustomExtensions ? ["setup", "csr", "extensions"] : ["setup", "csr"];
    }
    if (renewsFromStoredCsr) {
      // A template CA sets validity itself, which leaves this step with nothing to ask.
      const keys: RenewalStepKey[] = ["setup"];
      if (!isExternalTemplateProfile) keys.push("storedCsr");
      if (showCustomExtensions) keys.push("extensions");
      return keys;
    }
    const keys: RenewalStepKey[] = ["setup"];
    if (constraints.shouldShowSubjectSection || constraints.shouldShowSanSection)
      keys.push("subject");
    keys.push("options");
    if (showCustomExtensions) {
      keys.push("extensions");
    }
    return keys;
  }, [
    keySource,
    renewsFromStoredCsr,
    isExternalTemplateProfile,
    constraints.shouldShowSubjectSection,
    constraints.shouldShowSanSection,
    showCustomExtensions
  ]);

  const policy = usePolicyGuidance({
    policy: policyData,
    watch,
    clearErrors,
    isSubjectSectionShown: constraints.shouldShowSubjectSection,
    isSanSectionShown: constraints.shouldShowSanSection,
    isSubjectEvaluated: keySource !== CertificateRenewalKeySource.Csr && !renewsFromStoredCsr,
    isValidityEvaluated: !isExternalTemplateProfile,
    resetKey: certificate?.id
  });

  const { step, setStep, currentStepKey, goBack, goNext, onFormInvalid } = useWizardSteps({
    stepKeys,
    stepFields: STEP_FIELDS,
    invalidMessage: "Please fix the highlighted fields before renewing.",
    validateStep: async (fields) => {
      // Leaving a step reveals the findings on its own fields; entering it must stay quiet.
      policy.reveal(fields);
      if (nameRemovalError && (fields.includes("subjectAltNames") || fields.includes("csr")))
        return false;
      if (!(await trigger(fields as (keyof RenewalFormData)[]))) return false;
      return policy.findBlockedFields(fields).length === 0;
    }
  });

  const steps = useMemo(
    () =>
      stepKeys.map((key) => {
        const meta = isExternalTemplateProfile
          ? (EXTERNAL_TEMPLATE_STEP_META[key] ?? STEP_META[key])
          : STEP_META[key];
        const replayedMeta = hasOriginatingRequest
          ? { ...meta, ...(REPLAYED_STEP_COPY[key] ?? {}) }
          : meta;
        const showsReissueCopy = key === "setup" ? isReissueAvailable : isReissuing;
        return showsReissueCopy
          ? { ...replayedMeta, ...(REISSUE_STEP_COPY[key] ?? {}) }
          : replayedMeta;
      }),
    [stepKeys, isExternalTemplateProfile, hasOriginatingRequest, isReissueAvailable, isReissuing]
  );

  const subjectIssuerChanges = useMemo(
    () => issuerModifiedFields.filter((entry) => SUBJECT_ISSUER_FIELDS.has(entry.field)),
    [issuerModifiedFields]
  );

  const extensionsIssuerChanges = useMemo(
    () => issuerModifiedFields.filter((entry) => entry.field === "customExtensions"),
    [issuerModifiedFields]
  );

  // Without an extensions step, the options step is the only place left to show extension changes.
  const optionsIssuerChanges = useMemo(
    () =>
      issuerModifiedFields.filter((entry) => {
        if (SUBJECT_ISSUER_FIELDS.has(entry.field)) return false;
        if (entry.field === "customExtensions") return !showCustomExtensions;
        return entry.field === "keyAlgorithm" || !isExternalTemplateProfile;
      }),
    [issuerModifiedFields, isExternalTemplateProfile, showCustomExtensions]
  );

  const [isSeeded, setIsSeeded] = useState(false);
  const seededCertificateIdRef = useRef<string | null>(null);
  const seededTtlRef = useRef("");
  const seededKeyAlgorithmRef = useRef<string | undefined>(undefined);
  const newOrderTtlRef = useRef("");
  useEffect(() => {
    if (!isOpen) {
      seededCertificateIdRef.current = null;
      setIsSeeded(false);
      return;
    }
    if (
      !certificate ||
      !isPolicyResolved ||
      isRenewalPreviewPending ||
      seededCertificateIdRef.current === certificate.id
    )
      return;

    seededCertificateIdRef.current = certificate.id;
    const renewalDefaults = buildRenewalFormDefaults(certificate, constraints, renewalPreview);
    seededTtlRef.current = renewalDefaults.ttl ?? "";
    seededKeyAlgorithmRef.current = renewalDefaults.keyAlgorithm;
    newOrderTtlRef.current = "";
    // Seed the rows the policy requires so they are visible as fields from the start.
    const seeded = withRequiredRows(
      buildPolicyRules(policyData),
      renewalDefaults.subjectAttributes ?? [],
      renewalDefaults.subjectAltNames ?? []
    );
    reset({
      ...renewalDefaults,
      reissue: getValues("reissue"),
      subjectAttributes: seeded.subjectAttributes,
      subjectAltNames: seeded.subjectAltNames
    });
    setStep(0);
    setIsSeeded(true);
  }, [
    isOpen,
    certificate,
    isPolicyResolved,
    isRenewalPreviewPending,
    renewalPreview,
    constraints,
    policyData,
    reset,
    getValues
  ]);

  useEffect(() => {
    if (!isSeeded || !seededTtlRef.current) return;
    if (isReissuing) {
      newOrderTtlRef.current = getValues("ttl");
      setValue("ttl", capTtlToDays(seededTtlRef.current, REISSUE_MAX_VALIDITY_DAYS));
      return;
    }
    setValue("ttl", newOrderTtlRef.current || seededTtlRef.current);
  }, [isSeeded, isReissuing, getValues, setValue]);

  const closeWizard = () => {
    handlePopUpToggle("renewCertificate", false);
    reset();
    setStep(0);
  };

  const submitRenewal = async (formData: RenewalFormData) => {
    if (!certificateId) return;

    const attributes = buildRenewalRequestAttributes({
      formData,
      constraints,
      isExternalTemplateProfile
    });
    const result = await renewCertificate({
      certificateId,
      renewalKeySource: formData.keySource,
      ...(formData.keySource === CertificateRenewalKeySource.Csr && { csr: formData.csr }),
      ...(isReissuing && { externalConfiguration: { reissue: true } }),
      attributes: isReissuing ? { ...attributes, ttl: undefined } : attributes
    });

    let notificationText = `Certificate renewal submitted. This may take a few minutes to process. Certificate Request ID: ${result.certificateRequestId}`;
    if (result.status === CertificateRequestStatus.PENDING_APPROVAL) {
      notificationText =
        "Certificate renewal submitted successfully. Approval is required before the certificate can be issued.";
    } else if (isReissuing) {
      notificationText = `Certificate reissue submitted. This may take a few minutes to process. Certificate Request ID: ${result.certificateRequestId}`;
    } else if (result.certificate) {
      notificationText = "Certificate renewed successfully";
    }
    createNotification({ text: notificationText, type: "success" });

    closeWizard();

    if (currentOrg?.id && currentProject?.id && result.certificateId && result.certificate) {
      navigate({
        to: "/organizations/$orgId/cert-manager/certificates/$certificateId",
        params: {
          orgId: currentOrg.id,
          certificateId: result.certificateId
        },
        ...(applicationName && { search: { fromApplication: applicationName } })
      });
    }
  };

  const onFormSubmit = async (formData: RenewalFormData) => {
    if (!certificateId) return;

    // Reachable when a step was skipped or its values changed after it was cleared. Reveal the
    // whole offending step, so the finding is visible wherever in it the requester lands.
    const [blockedField] = policy.findBlockedFields(stepKeys.flatMap((key) => STEP_FIELDS[key]));
    if (blockedField) {
      const blockedStep = stepKeys.findIndex((key) => STEP_FIELDS[key].includes(blockedField));
      policy.reveal(blockedStep >= 0 ? STEP_FIELDS[stepKeys[blockedStep]] : [blockedField]);
      if (blockedStep >= 0) setStep(blockedStep);
      createNotification({
        text: "请先解决策略违规项，再续订此证书。",
        type: "error"
      });
      return;
    }

    if (nameRemovalError) {
      const namesStep = stepKeys.indexOf(
        keySource === CertificateRenewalKeySource.Csr ? "csr" : "subject"
      );
      if (namesStep >= 0) setStep(namesStep);
      createNotification({ text: nameRemovalError, type: "error" });
      return;
    }

    if (removedNames.length) {
      setPendingNameRemovalRenewal(formData);
      return;
    }

    await submitRenewal(formData);
  };

  const confirmNameRemoval = async () => {
    if (!pendingNameRemovalRenewal) return;
    setIsConfirmingNameRemoval(true);
    try {
      await submitRenewal(pendingNameRemovalRenewal);
    } finally {
      setIsConfirmingNameRemoval(false);
      setPendingNameRemovalRenewal(null);
    }
  };

  const keySourceOptions = useMemo(
    () => [
      {
        value: CertificateRenewalKeySource.Reuse,
        label: "复用现有密钥对",
        description: certificate?.hasPrivateKey
          ? "保留相同的私钥和公钥。"
          : "基于 Infisical 为此密钥保存的签名请求进行续期。其名称保持不变，仅可更改有效期和扩展字段。",
        isDisabled: !isReuseAllowed,
        disabledReason: reuseRefusalReason
      },
      {
        value: CertificateRenewalKeySource.New,
        label: "生成新密钥对",
        description: "使用全新密钥签发证书。",
        isDisabled: false
      },
      {
        value: CertificateRenewalKeySource.Csr,
        label: "使用 CSR",
        description: "请提供自带密钥的证书签名请求。",
        isDisabled: !isCsrAllowed,
        disabledReason: csrRefusalReason
      }
    ],
    [certificate?.hasPrivateKey, isReuseAllowed, isCsrAllowed, reuseRefusalReason, csrRefusalReason]
  );

  return (
    <CertificateWizardSheet
      isOpen={isOpen}
      onOpenChange={(open) => (open ? handlePopUpToggle("renewCertificate", true) : closeWizard())}
      icon={<RefreshCw className="h-5 w-5" />}
      title={isReissuing ? "重新签发证书" : "续订证书"}
      description={certificate?.commonName || certificate?.friendlyName || "证书"}
      steps={steps}
      activeStep={step}
      onStepChange={setStep}
      docsHref={PkiDocsUrls.applications.certificateRenewal}
      submitLabel={isReissuing ? "Reissue Certificate" : "Renew Certificate"}
      onSubmit={handleSubmit(onFormSubmit, onFormInvalid)}
      onBack={goBack}
      onContinue={goNext}
      isSubmitting={isSubmitting || isConfirmingNameRemoval}
      isSubmitDisabled={!certificate || !isSeeded}
      isContinueDisabled={!certificate || !isSeeded}
    >
      {currentStepKey === "setup" && (
        <div className="space-y-6">
          {isReissueAvailable && (
            <Controller
              control={control}
              name="reissue"
              render={({ field: { onChange, value } }) => (
                <ChoiceCards
                  label="DigiCert 订单"
                  idPrefix="digicert-order"
                  value={value ? DigiCertOrderChoice.Reissue : DigiCertOrderChoice.NewOrder}
                  onChange={(choice) => onChange(choice === DigiCertOrderChoice.Reissue)}
                  options={[
                    {
                      value: DigiCertOrderChoice.NewOrder,
                      label: "下新订单",
                      description: "在新的 DigiCert 订单上签发该证书。"
                    },
                    {
                      value: DigiCertOrderChoice.Reissue,
                      label: "重新签发当前订单",
                      description:
                        "在同一个 DigiCert 订单上签发证书，因此其有效期不能超过该订单。如需更长有效期，请下新订单。移除或更改名称将在 72 小时内吊销当前证书及该订单上的所有早期副本。"
                    }
                  ]}
                />
              )}
            />
          )}
          <Controller
            control={control}
            name="keySource"
            render={({ field: { onChange, value } }) => (
              <ChoiceCards
                label="密钥对"
                idPrefix="key-source"
                value={value}
                onChange={(nextKeySource) => {
                  onChange(nextKeySource);
                  if (nextKeySource === CertificateRenewalKeySource.Reuse) {
                    setValue("keyAlgorithm", seededKeyAlgorithmRef.current);
                  }
                }}
                options={keySourceOptions}
              />
            )}
          />
        </div>
      )}

      {currentStepKey === "csr" && (
        <div className="space-y-4">
          <Controller
            control={control}
            name="csr"
            render={({ field: { value, ...field }, fieldState: { error } }) => (
              <Field>
                <FieldLabel>
                  证书签名请求 <span className="text-danger">*</span>
                </FieldLabel>
                <TextArea
                  {...field}
                  value={value ?? ""}
                  spellCheck={false}
                  isError={Boolean(error || nameRemovalError)}
                  placeholder="-----BEGIN CERTIFICATE REQUEST-----"
                  rows={12}
                  className="w-full font-mono text-xs"
                />
                <FieldDescription>
                  主题、密钥和扩展字段均取自此 CSR。
                </FieldDescription>
                <FieldError
                  errors={[error ?? (nameRemovalError ? { message: nameRemovalError } : undefined)]}
                />
              </Field>
            )}
          />
          {removedNames.length > 0 && !nameRemovalError && (
            <NameRemovalWarning names={removedNames} />
          )}
          {!isExternalTemplateProfile && (
            <ValidityField
              control={control}
              label="有效期 (TTL)"
              isReadOnly={isReissuing}
              description={isReissuing ? REISSUE_VALIDITY_DESCRIPTION : undefined}
              hint={policy.ttlHint}
              policyError={policy.ttlError}
              revealPolicyError={policy.isRevealed("ttl")}
            />
          )}
        </div>
      )}

      {currentStepKey === "storedCsr" && (
        <div className="space-y-4">
          <ValidityField
            control={control}
            label="有效期 (TTL)"
            isReadOnly={isReissuing}
            description={isReissuing ? REISSUE_VALIDITY_DESCRIPTION : undefined}
            hint={policy.ttlHint}
            policyError={policy.ttlError}
            revealPolicyError={policy.isRevealed("ttl")}
          />
        </div>
      )}

      {currentStepKey === "subject" && (
        <div className="space-y-4">
          {constraints.shouldShowSubjectSection && (
            <SubjectAttributesField
              control={control}
              allowedAttributeTypes={selectableSubjectAttributeTypes}
              error={
                (!constraints.shouldShowSanSection && nameRemovalError) ||
                (formState.errors as { subjectAttributes?: { message?: string } }).subjectAttributes
                  ?.message
              }
              rowErrors={rowErrorsOf(
                (formState.errors as { subjectAttributes?: unknown }).subjectAttributes
              )}
              policyRows={policy.subject.rows}
              policyNotices={policy.subject.notices}
              revealPolicyErrors={policy.isRevealed("subjectAttributes")}
            />
          )}
          {constraints.shouldShowSanSection && (
            <SubjectAltNamesField
              control={control}
              allowedSanTypes={selectableSanTypes}
              allowsWildcards={policyData?.allowWildcardCertificates !== false}
              error={
                nameRemovalError ??
                (formState.errors as { subjectAltNames?: { message?: string } }).subjectAltNames
                  ?.message
              }
              rowErrors={rowErrorsOf(
                (formState.errors as { subjectAltNames?: unknown }).subjectAltNames
              )}
              policyRows={policy.sans.rows}
              policyNotices={policy.sans.notices}
              revealPolicyErrors={policy.isRevealed("subjectAltNames")}
            />
          )}
          {removedNames.length > 0 && !nameRemovalError && (
            <NameRemovalWarning names={removedNames} />
          )}
          <IssuerModifiedNotice fields={subjectIssuerChanges} />
        </div>
      )}

      {currentStepKey === "extensions" && (
        <div className="space-y-4">
          <RequestCustomExtensionsField
            control={control}
            declarations={NO_RENEWAL_DECLARATIONS}
            policyRules={policyData?.customExtensions}
            errorsByOid={policy.customExtensions.errorsByOid}
            revealPolicyErrors={policy.isRevealed("customExtensions")}
          />
          <IssuerModifiedNotice fields={extensionsIssuerChanges} />
        </div>
      )}

      {currentStepKey === "options" && (
        <div className="space-y-4">
          {!isExternalTemplateProfile && (
            <ValidityField
              control={control}
              className="mb-4"
              label="有效期 (TTL)"
              isReadOnly={isReissuing}
              description={
                isReissuing
                  ? REISSUE_VALIDITY_DESCRIPTION
                  : "续期后的证书自当前时间起在此期限内有效。"
              }
              hint={policy.ttlHint}
              policyError={policy.ttlError}
              revealPolicyError={policy.isRevealed("ttl")}
            />
          )}

          <AlgorithmSelectors
            control={control}
            availableSignatureAlgorithms={selectableSignatureAlgorithms}
            availableKeyAlgorithms={selectableKeyAlgorithms}
            caKeyAlgorithm={caKeyAlgorithm}
            isExternalCa={profile?.certificateAuthority?.isExternal}
            requiredKeyUsages={constraints.requiredKeyUsages}
            keyAlgorithmDisabledReason={
              keySource === CertificateRenewalKeySource.Reuse
                ? "The key algorithm is fixed while the existing key pair is reused."
                : undefined
            }
            hideSignatureAlgorithm={isExternalTemplateProfile}
            signatureError={formState.errors.signatureAlgorithm?.message}
            keyError={formState.errors.keyAlgorithm?.message}
            keyAlgorithmRequired={keySource !== CertificateRenewalKeySource.Reuse}
            keyAlgorithmPlaceholder={
              keySource === CertificateRenewalKeySource.Reuse
                ? "Unchanged (existing key pair)"
                : "Select key algorithm"
            }
          />

          {!isExternalTemplateProfile && (
            <div className="mt-4 space-y-6">
              <div>
                <KeyUsageSection
                  control={control}
                  title="密钥用途"
                  namePrefix="keyUsages"
                  options={selectableKeyUsages}
                  requiredUsages={constraints.requiredKeyUsages}
                  keyAlgorithm={watchedKeyAlgorithm}
                />
              </div>
              <div>
                <KeyUsageSection
                  control={control}
                  title="扩展密钥用途"
                  namePrefix="extendedKeyUsages"
                  options={selectableExtendedKeyUsages}
                  requiredUsages={constraints.requiredExtendedKeyUsages}
                />
              </div>
              {constraints.templateAllowsCA && (
                <BasicConstraintsField
                  control={control}
                  setValue={setValue}
                  isCA={watchedIsCA}
                  templateRequiresCA={constraints.templateRequiresCA}
                  maxPathLength={
                    constraints.maxPathLength === -1 ? undefined : constraints.maxPathLength
                  }
                  idPrefix="renewal"
                />
              )}
            </div>
          )}
          <IssuerModifiedNotice fields={optionsIssuerChanges} />
        </div>
      )}
      <AlertDialog
        open={pendingNameRemovalRenewal !== null}
        isPending={isConfirmingNameRemoval}
        onOpenChange={(open) => {
          if (!open) setPendingNameRemovalRenewal(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>重新签发但不含 {removedNames.join(", ")}?</AlertDialogTitle>
            <AlertDialogDescription>
              新证书签发后，DigiCert 将在 72 小时内吊销当前证书以及此订单下的任何早期重签和副本证书。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button
              variant="danger"
              size="sm"
              isPending={isConfirmingNameRemoval}
              onClick={confirmNameRemoval}
            >
              重新签发证书
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CertificateWizardSheet>
  );
};
