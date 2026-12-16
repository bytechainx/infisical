import { type ReactNode, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { MultiStep, type MultiStepStep } from "@infisical/cipher/ui/multi-step";
import { RadioGroup, RadioGroupCard } from "@infisical/cipher/ui/radio-group";
import { Textarea } from "@infisical/cipher/ui/textarea";

import type {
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
import { isExternalTemplateCa } from "@app/helpers/certificateUtils";
import { caSupportsCapability } from "@app/hooks/api/ca/constants";
import { CaCapability, CaType } from "@app/hooks/api/ca/enums";
import type { TCertificatePolicy } from "@app/hooks/api/certificatePolicies/types";
import {
  IssuerType,
  type TCertificateProfileWithDetails
} from "@app/hooks/api/certificateProfiles/types";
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
import type { TCertificate, TCertificateRenewalPreview } from "@app/hooks/api/certificates/types";
import {
  DEFAULT_TEMPLATE_CONSTRAINTS,
  deriveTemplateConstraints,
  type TemplateConstraints,
  useCertificatePolicyOptions
} from "@app/hooks/useCertificatePolicy";
import type { RenewalFormData } from "@app/pages/cert-manager/CertificatesPage/components/CertificateRenewalModal";

import { useOrgId } from "../../../access/permissions";
import { failed, readableFailure, saved } from "../../../access/toast";
import { useMultiStepClose } from "../../../components/use-multi-step-close";
import { useV4Adapter } from "../../../data/adapters";
import { certificateHref, useGo } from "../../../links";
import { certificateName } from "../certificate";
import {
  AlgorithmSelectors,
  BasicConstraintsField,
  CustomExtensionsField,
  IssuerModifiedNotice,
  SubjectAltNamesField,
  SubjectAttributesField,
  UsageChecks,
  ValidityField
} from "./request-fields";
import {
  type ExtensionRow,
  keyed,
  type PolicyField,
  type RequestErrors,
  type SanRow,
  type SubjectRow,
  usePolicyGuidance
} from "./request-model";

type StepKey = "setup" | "csr" | "storedCsr" | "subject" | "options" | "extensions";

type StepCopy = { title: string; description: string };

const STEP_COPY: Record<StepKey, StepCopy> = {
  setup: { title: "续期设置", description: "选择此次续期如何处理密钥对。" },
  csr: {
    title: "签名请求",
    description: "请提供此次续期的 CSR 并设置有效期。"
  },
  storedCsr: { title: "有效期", description: "设置此次续期的有效期。" },
  subject: {
    title: "主题",
    description: "以下内容已从当前证书复制。仅修改需要变更的部分。"
  },
  options: {
    title: "选项",
    description: "在配置文件策略范围内设置有效期、算法和密钥用途。"
  },
  extensions: {
    title: "自定义扩展",
    description: "以下内容已从当前证书复制。仅修改需要变更的部分。"
  }
};

const REPLAYED_COPY: Partial<Record<StepKey, Partial<StepCopy>>> = {
  subject: {
    description: "以下内容已从原始请求复制。仅修改需要变更的部分。"
  },
  extensions: {
    description: "以下内容已从原始请求复制。仅修改需要变更的部分。"
  }
};

const EXTERNAL_TEMPLATE_COPY: Partial<Record<StepKey, Partial<StepCopy>>> = {
  options: { description: "选择续期证书的密钥算法。" },
  csr: { description: "请提供此次续期的 CSR。" }
};

const REISSUE_COPY: Partial<Record<StepKey, Partial<StepCopy>>> = {
  setup: { description: "选择 DigiCert 订单和密钥对。" },
  csr: { description: "请提供此次重新签发的 CSR。" },
  options: { description: "在配置文件的策略内设置算法和密钥用途。" }
};

const STEP_FIELDS: Record<StepKey, string[]> = {
  setup: ["keySource"],
  csr: ["csr", "ttl"],
  storedCsr: ["ttl"],
  subject: ["subjectAttributes", "subjectAltNames"],
  options: ["ttl", "signatureAlgorithm", "keyAlgorithm", "keyUsages", "extendedKeyUsages"],
  extensions: ["customExtensions"]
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

const REISSUE_MAX_VALIDITY_DAYS = 199;
const REISSUE_VALIDITY_DESCRIPTION = `Same as the current certificate, up to ${REISSUE_MAX_VALIDITY_DAYS} days. DigiCert also caps it at the end of the order.`;

type Draft = {
  keySource: CertificateRenewalKeySource;
  reissue: boolean;
  csr: string;
  ttl: string;
  subjectAttributes: SubjectRow[];
  subjectAltNames: SanRow[];
  basicConstraints: { isCA: boolean; pathLength?: number | null };
  signatureAlgorithm: string;
  keyAlgorithm: string;
  keyUsages: Record<string, boolean | undefined>;
  extendedKeyUsages: Record<string, boolean | undefined>;
  customExtensions: ExtensionRow[];
};

const initialDraft = (
  cert: TCertificate,
  constraints: TemplateConstraints,
  policy: TCertificatePolicy | undefined,
  preview: TCertificateRenewalPreview | undefined,
  caKeyAlgorithm?: string | null
): Draft => {
  const defaults = buildRenewalFormDefaults(cert, constraints, preview);
  const seeded = withRequiredRows(
    buildPolicyRules(policy),
    defaults.subjectAttributes ?? [],
    defaults.subjectAltNames ?? []
  );
  const signatureAlgorithm = defaults.signatureAlgorithm ?? "";
  const keyAlgorithm = defaults.keyAlgorithm ?? "";
  return {
    keySource: CertificateRenewalKeySource.New,
    reissue: false,
    csr: "",
    ttl: defaults.ttl,
    subjectAttributes: keyed(seeded.subjectAttributes),
    subjectAltNames: keyed(seeded.subjectAltNames),
    basicConstraints: defaults.basicConstraints ?? { isCA: false },
    signatureAlgorithm: getSignatureIncompatibilityReason(
      signatureAlgorithm,
      caKeyAlgorithm,
      keyAlgorithm
    )
      ? ""
      : signatureAlgorithm,
    keyAlgorithm,
    keyUsages: defaults.keyUsages ?? {},
    extendedKeyUsages: defaults.extendedKeyUsages ?? {},
    customExtensions: keyed(
      (defaults.customExtensions ?? []).map((extension) => ({ ...extension }))
    )
  };
};

const keySourceRefusals = ({
  cert,
  profile,
  preview
}: {
  cert: TCertificate;
  profile?: TCertificateProfileWithDetails;
  preview?: TCertificateRenewalPreview;
}) => {
  const isSelfSigned =
    (profile?.issuerType ?? (cert.caId ? IssuerType.CA : IssuerType.SELF_SIGNED)) ===
    IssuerType.SELF_SIGNED;
  const isIssuedByAcm = profile?.certificateAuthority?.externalType === CaType.AWS_ACM_PUBLIC_CA;
  const isKeyless = cert.hasPrivateKey === false;
  const cannotRenewFromCsr =
    cert.canRenewFromCsr === undefined
      ? preview?.hasOriginatingCsr === false
      : !cert.canRenewFromCsr;
  let reuse: string | undefined;
  if (isSelfSigned && isKeyless)
    reuse =
      "Infisical does not hold this certificate's private key, which is what signs a self-signed certificate.";
  else if (isIssuedByAcm)
    reuse =
      "AWS Certificate Manager can't issue from a signing request, so it can't reuse a key pair. Generate a new key pair.";
  else if (!isSelfSigned && isKeyless && cannotRenewFromCsr)
    reuse =
      "Infisical holds neither this certificate's private key nor a signing request it can renew from. Generate a new key pair, or use a CSR generated from the existing key.";
  else if (!isSelfSigned && cert.caType === CertificateIssuerKind.External && !isKeyless)
    reuse =
      "This certificate authority can reuse a key pair only from a signing request, not from a private key Infisical holds. Generate a new key pair, or export the private key and use a CSR generated from it.";
  let csr: string | undefined;
  if (isSelfSigned)
    csr =
      "A self-signed certificate is signed by its own private key, which a signing request does not carry.";
  else if (isIssuedByAcm) csr = "AWS Certificate Manager can't issue from a signing request.";
  return { reuse, csr, isKeyless };
};

const toFormData = (draft: Draft, renewsFromStoredCsr: boolean): RenewalFormData => ({
  ...draft,
  renewsFromStoredCsr
});

const RenewWizard = ({
  cert,
  profile,
  policy,
  preview,
  applicationName,
  canRevoke,
  onClose
}: {
  cert: TCertificate;
  profile?: TCertificateProfileWithDetails;
  policy?: TCertificatePolicy;
  preview?: TCertificateRenewalPreview;
  applicationName?: string;
  canRevoke: boolean;
  onClose: () => void;
}) => {
  const orgId = useOrgId();
  const go = useGo();
  const renew = useV4Adapter("certificates").useRenewCertificate();
  const constraints = policy ? deriveTemplateConstraints(policy) : DEFAULT_TEMPLATE_CONSTRAINTS;
  const {
    filteredKeyUsages,
    filteredExtendedKeyUsages,
    availableSignatureAlgorithms,
    availableKeyAlgorithms
  } = useCertificatePolicyOptions(constraints);
  const caKeyAlgorithm = profile?.certificateAuthority?.keyAlgorithm;
  const externalType = (profile?.certificateAuthority?.externalType as CaType | undefined) ?? null;
  const isExternalTemplate = isExternalTemplateCa(externalType);
  const supportsExtensions = caSupportsCapability(
    externalType ?? CaType.INTERNAL,
    CaCapability.CUSTOM_EXTENSIONS
  );
  const isReissueAvailable =
    cert.externalMetadata?.type === CaType.DIGICERT &&
    caSupportsCapability(externalType ?? CaType.INTERNAL, CaCapability.REISSUE_CERTIFICATES);
  const hasOriginatingRequest = preview?.hasOriginatingRequest ?? false;
  const issuerModifiedFields = preview?.issuerModifiedFields ?? [];

  const [initial] = useState(() =>
    initialDraft(cert, constraints, policy, preview, caKeyAlgorithm)
  );
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<RequestErrors>({});
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const newOrderTtl = useRef("");
  const [confirmingRemoval, setConfirmingRemoval] = useState(false);
  const [isConfirmPending, setIsConfirmPending] = useState(false);
  const completed = useRef(false);

  const refusals = keySourceRefusals({ cert, profile, preview });
  const renewsFromStoredCsr =
    draft.keySource === CertificateRenewalKeySource.Reuse && refusals.isKeyless;
  const isCsr = draft.keySource === CertificateRenewalKeySource.Csr;
  const isReissuing = isReissueAvailable && draft.reissue;
  const showExtensions = policy?.customExtensions?.length !== 0 && supportsExtensions;

  const guidance = usePolicyGuidance({
    policy,
    subjectAttributes: draft.subjectAttributes,
    subjectAltNames: draft.subjectAltNames,
    ttl: draft.ttl,
    customExtensions: draft.customExtensions,
    isSubjectSectionShown: constraints.shouldShowSubjectSection,
    isSanSectionShown: constraints.shouldShowSanSection,
    isSubjectEvaluated: !isCsr && !renewsFromStoredCsr,
    isValidityEvaluated: !isExternalTemplate,
    resetKey: cert.id
  });

  const patch = (next: Partial<Draft>, touched: PolicyField[] = []) => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors((current) => {
      const cleared = { ...current };
      Object.keys(next).forEach((key) => delete cleared[key]);
      return cleared;
    });
    if (touched.length) {
      guidance.hide(touched);
      if (touched.some((field) => field === "subjectAttributes" || field === "subjectAltNames"))
        setRowErrors({});
    }
  };

  const removedNames = (() => {
    if (!isReissuing) return [];
    if (isCsr) return getRemovedCertificateNamesFromCsr({ certificate: cert, csr: draft.csr });
    return getRemovedCertificateNames({
      certificate: cert,
      formData: {
        subjectAttributes: draft.subjectAttributes,
        subjectAltNames: draft.subjectAltNames
      },
      constraints
    });
  })();
  const nameRemovalError =
    removedNames.length && !canRevoke
      ? "Removing or changing a name on a reissue revokes the current certificate, and you don't have permission to revoke it."
      : undefined;

  const stepKeys = ((): StepKey[] => {
    if (isCsr) return showExtensions ? ["setup", "csr", "extensions"] : ["setup", "csr"];
    if (renewsFromStoredCsr)
      return [
        "setup",
        ...(isExternalTemplate ? [] : (["storedCsr"] as const)),
        ...(showExtensions ? (["extensions"] as const) : [])
      ];
    return [
      "setup",
      ...(constraints.shouldShowSubjectSection || constraints.shouldShowSanSection
        ? (["subject"] as const)
        : []),
      "options",
      ...(showExtensions ? (["extensions"] as const) : [])
    ];
  })();

  const copyOf = (key: StepKey): StepCopy => {
    const base = { ...STEP_COPY[key], ...(isExternalTemplate ? EXTERNAL_TEMPLATE_COPY[key] : {}) };
    const replayed = hasOriginatingRequest ? { ...base, ...REPLAYED_COPY[key] } : base;
    const showsReissue = key === "setup" ? isReissueAvailable : isReissuing;
    return showsReissue ? { ...replayed, ...REISSUE_COPY[key] } : replayed;
  };

  const validateFields = (fields: string[]) => {
    const next: RequestErrors = {};
    const nextRows: Record<string, string> = {};
    if (fields.includes("csr") && isCsr && !draft.csr.trim())
      next.csr = "A certificate signing request is required";
    if (fields.includes("ttl") && !isExternalTemplate && !draft.ttl.trim())
      next.ttl = "TTL is required";
    if (!isExternalTemplate && !isCsr && !renewsFromStoredCsr) {
      if (fields.includes("signatureAlgorithm") && !draft.signatureAlgorithm)
        next.signatureAlgorithm = "Signature algorithm is required";
      if (
        fields.includes("keyAlgorithm") &&
        draft.keySource === CertificateRenewalKeySource.New &&
        !draft.keyAlgorithm
      )
        next.keyAlgorithm = "Key algorithm is required";
    }
    if (fields.includes("subjectAttributes"))
      [...draft.subjectAttributes, ...draft.subjectAltNames].forEach((row) => {
        if (!row.value.trim()) nextRows[row.key] = "Value is required";
      });
    setErrors(next);
    setRowErrors(nextRows);
    return Object.keys(next).length === 0 && Object.keys(nextRows).length === 0;
  };

  const leaveStep = (key: StepKey) => {
    const fields = STEP_FIELDS[key];
    guidance.reveal(fields);
    if (nameRemovalError && (fields.includes("subjectAltNames") || fields.includes("csr")))
      return false;
    if (!validateFields(fields)) return false;
    return guidance.findBlockedFields(fields).length === 0;
  };

  const submit = async () => {
    const attributes = buildRenewalRequestAttributes({
      formData: toFormData(draft, renewsFromStoredCsr),
      constraints,
      isExternalTemplateProfile: isExternalTemplate
    });
    const result = await renew
      .mutateAsync({
        certificateId: cert.id,
        renewalKeySource: draft.keySource,
        ...(isCsr && { csr: draft.csr }),
        ...(isReissuing && { externalConfiguration: { reissue: true } }),
        attributes: isReissuing ? { ...attributes, ttl: undefined } : attributes
      })
      .catch(readableFailure("Failed to renew certificate"));
    if (result.status === CertificateRequestStatus.PENDING_APPROVAL)
      saved(
        "Certificate renewal submitted successfully. Approval is required before the certificate can be issued."
      );
    else if (isReissuing)
      saved(
        `Certificate reissue submitted. This may take a few minutes to process. Certificate Request ID: ${result.certificateRequestId}`
      );
    else if (result.certificate) saved("Certificate renewed successfully");
    else
      saved(
        `Certificate renewal submitted. This may take a few minutes to process. Certificate Request ID: ${result.certificateRequestId}`
      );
    completed.current = true;
    if (result.certificateId && result.certificate)
      go(certificateHref(orgId, result.certificateId, { applicationName }));
  };

  const validateLast = (key: StepKey) => {
    if (!leaveStep(key)) return false;
    const allFields = stepKeys.flatMap((stepKey) => STEP_FIELDS[stepKey]);
    const [blocked] = guidance.findBlockedFields(allFields);
    if (blocked) {
      const blockedStep = stepKeys.findIndex((stepKey) => STEP_FIELDS[stepKey].includes(blocked));
      guidance.reveal(blockedStep >= 0 ? STEP_FIELDS[stepKeys[blockedStep]] : [blocked]);
      if (blockedStep >= 0) setStep(blockedStep);
      failed("Resolve the policy violations before renewing this certificate.");
      return false;
    }
    if (nameRemovalError) {
      const namesStep = stepKeys.indexOf(isCsr ? "csr" : "subject");
      if (namesStep >= 0) setStep(namesStep);
      failed(nameRemovalError);
      return false;
    }
    if (removedNames.length) {
      setConfirmingRemoval(true);
      return false;
    }
    return true;
  };

  const close = () => {
    completed.current = false;
    onClose();
  };

  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: step > 0 || JSON.stringify(draft) !== JSON.stringify(initial),
    onDiscard: close
  });
  const requestClose = () => (completed.current ? close() : requestDiscard());

  const validityField = (description?: string) => (
    <ValidityField
      value={draft.ttl}
      onChange={(ttl) => patch({ ttl }, ["ttl"])}
      readOnly={isReissuing}
      description={isReissuing ? REISSUE_VALIDITY_DESCRIPTION : description}
      error={errors.ttl}
      hint={guidance.ttlHint}
      policyError={guidance.ttlError}
      revealPolicy={guidance.isRevealed("ttl")}
    />
  );

  const subjectChanges = issuerModifiedFields.filter((entry) =>
    SUBJECT_ISSUER_FIELDS.has(entry.field)
  );
  const extensionChanges = issuerModifiedFields.filter(
    (entry) => entry.field === "customExtensions"
  );
  const optionChanges = issuerModifiedFields.filter((entry) => {
    if (SUBJECT_ISSUER_FIELDS.has(entry.field)) return false;
    if (entry.field === "customExtensions") return !showExtensions;
    return entry.field === "keyAlgorithm" || !isExternalTemplate;
  });

  const removalWarning = removedNames.length > 0 && !nameRemovalError && (
    <Alert tone="warn" title="DigiCert 将吊销当前证书">
      {`此次重新签发将移除 ${removedNames.join(", ")}。新证书签发后，DigiCert 将在 72 小时内吊销当前证书以及此订单下此前的所有重新签发证书和副本。`}
    </Alert>
  );

  const keySourceOptions = [
    {
      value: CertificateRenewalKeySource.Reuse,
      title: "复用现有密钥对",
      description: cert.hasPrivateKey
        ? "保留相同的私钥和公钥。"
        : "基于 Infisical 为此密钥保存的签名请求进行续期。其名称保持不变，仅可更改有效期和扩展字段。",
      refusal: refusals.reuse
    },
    {
      value: CertificateRenewalKeySource.New,
      title: "生成新密钥对",
      description: "使用全新密钥签发证书。"
    },
    {
      value: CertificateRenewalKeySource.Csr,
      title: "使用 CSR",
      description: "请提供自带密钥的证书签名请求。",
      refusal: refusals.csr
    }
  ];

  const content: Record<StepKey, ReactNode> = {
    setup: (
      <Stack gap={24}>
        {isReissueAvailable && (
          <Field label="DigiCert 订单" group>
            <RadioGroup
              value={draft.reissue ? "reissue" : "new-order"}
              onValueChange={(choice) => {
                const reissue = choice === "reissue";
                if (reissue === draft.reissue) return;
                if (reissue) {
                  newOrderTtl.current = draft.ttl;
                  patch({ reissue, ttl: capTtlToDays(initial.ttl, REISSUE_MAX_VALIDITY_DAYS) });
                } else patch({ reissue, ttl: newOrderTtl.current || initial.ttl });
              }}
            >
              <RadioGroupCard
                value="new-order"
                title="下新订单"
                description="在新的 DigiCert 订单上签发该证书。"
              />
              <RadioGroupCard
                value="reissue"
                title="重新签发当前订单"
                description="在同一个 DigiCert 订单上签发证书，因此其有效期不能超过该订单。如需更长有效期，请下新订单。移除或更改名称将在 72 小时内吊销当前证书及该订单上的所有早期副本。"
              />
            </RadioGroup>
          </Field>
        )}
        <Field label="密钥对" group>
          <RadioGroup
            value={draft.keySource}
            onValueChange={(next) => {
              const keySource = next as CertificateRenewalKeySource;
              if (keySource === CertificateRenewalKeySource.Reuse) {
                const signatureIncompatible =
                  draft.signatureAlgorithm &&
                  getSignatureIncompatibilityReason(
                    draft.signatureAlgorithm,
                    caKeyAlgorithm,
                    initial.keyAlgorithm
                  );
                patch({
                  keySource,
                  keyAlgorithm: initial.keyAlgorithm,
                  ...(signatureIncompatible ? { signatureAlgorithm: "" } : {})
                });
                return;
              }
              patch({ keySource });
            }}
          >
            {keySourceOptions.map((option) => (
              <RadioGroupCard
                key={option.value}
                value={option.value}
                title={option.title}
                description={option.refusal ?? option.description}
                disabled={Boolean(option.refusal)}
              />
            ))}
          </RadioGroup>
        </Field>
      </Stack>
    ),
    csr: (
      <Stack gap={16}>
        <Field
          label="证书签名请求"
          error={errors.csr ?? nameRemovalError}
          description="主题、密钥和扩展字段均取自此 CSR。"
        >
          <Textarea
            mono
            rows={12}
            spellCheck={false}
            placeholder="-----BEGIN CERTIFICATE REQUEST-----"
            value={draft.csr}
            aria-invalid={Boolean(errors.csr ?? nameRemovalError)}
            onChange={(event) => patch({ csr: event.target.value })}
          />
        </Field>
        {removalWarning}
        {!isExternalTemplate && validityField()}
      </Stack>
    ),
    storedCsr: validityField(),
    subject: (
      <Stack gap={24}>
        {constraints.shouldShowSubjectSection && (
          <SubjectAttributesField
            rows={draft.subjectAttributes}
            onChange={(subjectAttributes) => patch({ subjectAttributes }, ["subjectAttributes"])}
            allowedTypes={[
              ...new Set<CertSubjectAttributeType>([
                ...constraints.allowedSubjectAttributeTypes,
                ...draft.subjectAttributes.map((row) => row.type)
              ])
            ]}
            error={constraints.shouldShowSanSection ? undefined : nameRemovalError}
            rowErrors={rowErrors}
            guidance={guidance.subject}
            revealPolicy={guidance.isRevealed("subjectAttributes")}
          />
        )}
        {constraints.shouldShowSanSection && (
          <SubjectAltNamesField
            rows={draft.subjectAltNames}
            allowsWildcards={policy?.allowWildcardCertificates !== false}
            onChange={(subjectAltNames) => patch({ subjectAltNames }, ["subjectAltNames"])}
            allowedTypes={[
              ...new Set<CertSubjectAlternativeNameType>([
                ...constraints.allowedSanTypes,
                ...draft.subjectAltNames.map((row) => row.type)
              ])
            ]}
            error={nameRemovalError}
            rowErrors={rowErrors}
            guidance={guidance.sans}
            revealPolicy={guidance.isRevealed("subjectAltNames")}
          />
        )}
        {removalWarning}
        <IssuerModifiedNotice fields={subjectChanges} />
      </Stack>
    ),
    options: (
      <Stack gap={24}>
        {!isExternalTemplate &&
          validityField("The renewed certificate is valid for this long, starting now.")}
        <AlgorithmSelectors
          signatureOptions={unionUsageOptions(
            availableSignatureAlgorithms,
            SIGNATURE_ALGORITHMS_OPTIONS,
            draft.signatureAlgorithm
          )}
          keyOptions={unionUsageOptions(
            availableKeyAlgorithms,
            certKeyAlgorithms,
            draft.keyAlgorithm
          )}
          signatureAlgorithm={draft.signatureAlgorithm}
          keyAlgorithm={draft.keyAlgorithm}
          onChange={(next) => {
            const nextKeyAlgorithm =
              next.keyAlgorithm !== undefined ? next.keyAlgorithm : draft.keyAlgorithm;
            const nextSignatureAlgorithm =
              next.signatureAlgorithm !== undefined
                ? next.signatureAlgorithm
                : draft.signatureAlgorithm;
            if (
              nextSignatureAlgorithm &&
              getSignatureIncompatibilityReason(
                nextSignatureAlgorithm,
                caKeyAlgorithm,
                nextKeyAlgorithm
              )
            ) {
              patch({ ...next, signatureAlgorithm: "" });
              return;
            }
            patch(next);
          }}
          signatureError={errors.signatureAlgorithm}
          keyError={errors.keyAlgorithm}
          hideSignatureAlgorithm={isExternalTemplate}
          caKeyAlgorithm={caKeyAlgorithm}
          isExternalCa={profile?.certificateAuthority?.isExternal}
          requiredKeyUsages={constraints.requiredKeyUsages}
          keyDisabledReason={
            draft.keySource === CertificateRenewalKeySource.Reuse
              ? "The key algorithm is fixed while the existing key pair is reused."
              : undefined
          }
          keyPlaceholder={
            draft.keySource === CertificateRenewalKeySource.Reuse
              ? "Unchanged (existing key pair)"
              : "Select key algorithm"
          }
        />
        {!isExternalTemplate && (
          <>
            <UsageChecks
              legend="密钥用途"
              options={unionUsageOptions(
                filteredKeyUsages,
                KEY_USAGES_OPTIONS,
                Object.keys(draft.keyUsages).sort().join(",")
              )}
              required={constraints.requiredKeyUsages}
              value={draft.keyUsages}
              keyAlgorithm={draft.keyAlgorithm}
              onChange={(keyUsages) => patch({ keyUsages })}
            />
            <UsageChecks
              legend="扩展密钥用途"
              options={unionUsageOptions(
                filteredExtendedKeyUsages,
                EXTENDED_KEY_USAGES_OPTIONS,
                Object.keys(draft.extendedKeyUsages).sort().join(",")
              )}
              required={constraints.requiredExtendedKeyUsages}
              value={draft.extendedKeyUsages}
              onChange={(extendedKeyUsages) => patch({ extendedKeyUsages })}
            />
            {constraints.templateAllowsCA && (
              <BasicConstraintsField
                isCA={draft.basicConstraints.isCA}
                pathLength={draft.basicConstraints.pathLength}
                onChange={(basicConstraints) => patch({ basicConstraints })}
                requiresCA={constraints.templateRequiresCA}
                maxPathLength={
                  constraints.maxPathLength === -1 ? undefined : constraints.maxPathLength
                }
              />
            )}
          </>
        )}
        <IssuerModifiedNotice fields={optionChanges} />
      </Stack>
    ),
    extensions: (
      <Stack gap={16}>
        <CustomExtensionsField
          rows={draft.customExtensions}
          onChange={(customExtensions) => patch({ customExtensions }, ["customExtensions"])}
          declarations={[]}
          policyRules={policy?.customExtensions}
          errorsByOid={guidance.customExtensions.errorsByOid}
          revealPolicy={guidance.isRevealed("customExtensions")}
        />
        <IssuerModifiedNotice fields={extensionChanges} />
      </Stack>
    )
  };

  const steps: MultiStepStep[] = stepKeys.map((key, index) => {
    const copy = copyOf(key);
    const isLast = index === stepKeys.length - 1;
    return {
      title: copy.title,
      description: copy.description,
      content: content[key],
      validate: () => (isLast ? validateLast(key) : leaveStep(key))
    };
  });

  const label = isReissuing ? "Reissue certificate" : "Renew certificate";

  const stepClose = useMultiStepClose();

  return (
    <>
      <MultiStep
        onCancel={stepClose.onCancel}
        variant="sheet"
        completeVariant="accent"
        size="lg"
        title={label}
        description={certificateName(cert)}
        open
        step={Math.min(step, steps.length - 1)}
        onStepChange={stepClose.step(setStep)}
        onOpenChange={stepClose.open((next) => !next && requestClose())}
        completeLabel={label}
        onComplete={submit}
        steps={steps}
      />
      <AlertDialog
        open={confirmingRemoval}
        onOpenChange={(open) => !open && !isConfirmPending && setConfirmingRemoval(false)}
      >
        <AlertDialogContent tone="danger" pending={isConfirmPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>{`确定要在不包含 ${removedNames.join(", ")} 的情况下重新签发吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              新证书签发后，DigiCert 将在 72 小时内吊销当前证书以及此订单下的任何早期重签和副本证书。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              loading={isConfirmPending}
              onClick={async () => {
                setIsConfirmPending(true);
                try {
                  await submit();
                  setConfirmingRemoval(false);
                  close();
                } catch (error) {
                  failed("Failed to reissue certificate", error);
                } finally {
                  setIsConfirmPending(false);
                }
              }}
            >
              重新签发证书
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        description="您的续期设置将会丢失。"
      />
    </>
  );
};

export const RenewCertificateSheet = ({
  cert,
  applicationName,
  canRevoke,
  onClose
}: {
  cert: TCertificate;
  applicationName?: string;
  canRevoke: boolean;
  onClose: () => void;
}) => {
  const { data: preview, isPending: isPreviewPending } = useV4Adapter(
    "certificates"
  ).useRenewalPreview(cert.id);
  const pkiPolicies = useV4Adapter("pkiPolicies");
  const { data: profile } = pkiPolicies.useProfile({ profileId: cert.profileId ?? "" });
  const { data: policy } = pkiPolicies.usePolicy({
    policyId: profile?.certificatePolicyId ?? "",
    applicationId: cert.applicationId ?? undefined
  });
  const isPolicyResolved = Boolean(policy) || (Boolean(profile) && !profile?.certificatePolicyId);
  if (!isPolicyResolved || isPreviewPending)
    return (
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        size="lg"
        title="续订证书"
        description={certificateName(cert)}
        open
        onOpenChange={(next) => !next && onClose()}
        steps={[
          {
            title: "续期设置",
            content: <Loader label="正在加载续期设置" />,
            disabledReason: "Loading renewal settings"
          }
        ]}
      />
    );
  return (
    <RenewWizard
      cert={cert}
      profile={profile}
      policy={policy}
      preview={preview}
      applicationName={applicationName}
      canRevoke={canRevoke}
      onClose={onClose}
    />
  );
};
