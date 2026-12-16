import { useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format } from "date-fns";

import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { getCaIssuanceCapabilities } from "@app/hooks/api/ca/capabilities";
import { CaStatus, CaType } from "@app/hooks/api/ca/enums";
import { DigiCertCaPurpose } from "@app/hooks/api/ca/types";
import { type HsmKeyAlgorithm, hsmKeyAlgorithmLabels } from "@app/hooks/api/hsmConnectors/types";
import {
  CertKeySource,
  HSM_SUPPORTED_KEY_ALGORITHMS,
  SignerKeyAlgorithm,
  signerKeyAlgorithmLabels,
  SignerMemberRole,
  signerMemberRoleDescriptions,
  signerMemberRoleLabels,
  SignerStatus,
  signerStatusLabels,
  type TSigner,
  type TSignerMember
} from "@app/hooks/api/signers/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { useProjectPermission } from "../../access/permissions";
import { errorMessage } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { hsmKeySourceReason, keySourceOptions } from "../components/key-source";
import { AddHsmConnectorSheet } from "../SettingsPage/hsm-connector-wizard";

const DOCS = "https://infisical.com/docs/documentation/platform/pki/code-signing";

export const CODE_SIGNING_DOCS = {
  signers: `${DOCS}/signers`,
  createSigner: `${DOCS}/signers#create-a-signer`,
  editSigner: `${DOCS}/signers#edit-a-signer`,
  policy: `${DOCS}/approvals#configure-the-approval-policy`,
  requestToSign: `${DOCS}/approvals#request-to-sign`,
  preApprove: `${DOCS}/approvals#pre-approve-signing`,
  connect: `${DOCS}/overview`,
  pkcs11: `${DOCS}/pkcs11-module`,
  ksp: `${DOCS}/windows-ksp`
};

export const SIGNERS_PAGE_SIZE = 25;

export const dateOnly = (value: string) => format(new Date(value), "MMM d, yyyy");
export const dateTime = (value: string) => format(new Date(value), "MMM d, yyyy HH:mm");
export const dateTimeSeconds = (value: string) => format(new Date(value), "MMM d, yyyy HH:mm:ss");

const STATUS_TONES: Record<SignerStatus, "ok" | "warn" | "bad" | "outline"> = {
  [SignerStatus.Active]: "ok",
  [SignerStatus.Pending]: "warn",
  [SignerStatus.Failed]: "bad",
  [SignerStatus.Expired]: "bad",
  [SignerStatus.Disabled]: "outline",
  [SignerStatus.RevocationPending]: "warn",
  [SignerStatus.Revoked]: "bad"
};

export const signerStatusNote = (signer: TSigner) => {
  if (signer.status === SignerStatus.Failed && signer.certificateFailureReason)
    return signer.certificateFailureReason;
  if (signer.status === SignerStatus.Pending && signer.certificateFailureReason)
    return `Last attempt failed, retrying. ${signer.certificateFailureReason}`;
  if (signer.status === SignerStatus.Pending && signer.externalOrder)
    return `DigiCert order #${signer.externalOrder.orderId} is awaiting approval. DigiCert sent an approval link to the order's approver, and issuance completes automatically once they approve it.`;
  return undefined;
};

export const SignerStatusBadge = ({
  signer,
  note = signerStatusNote(signer),
  size
}: {
  signer: TSigner;
  note?: string | null;
  size?: "control-sm";
}) => {
  const badge = (
    <Badge
      tone={STATUS_TONES[signer.status] ?? "outline"}
      dot
      size={size}
      collapse={Boolean(size)}
      tabIndex={note ? 0 : undefined}
    >
      {signerStatusLabels[signer.status] ?? signer.status}
    </Badge>
  );
  return note ? <Tooltip content={note}>{badge}</Tooltip> : badge;
};

export const SIGNER_ROLE_OPTIONS = Object.values(SignerMemberRole).map((role) => ({
  value: role,
  label: signerMemberRoleLabels[role],
  description: signerMemberRoleDescriptions[role]
}));

export type SignerMemberKind = "user" | "identity" | "group";

export const SIGNER_MEMBER_KINDS: { value: SignerMemberKind; label: string; single: string }[] = [
  { value: "user", label: "用户", single: "User" },
  { value: "identity", label: "机器身份", single: "Machine identity" },
  { value: "group", label: "组", single: "Group" }
];

export const memberKind = (member: TSignerMember): SignerMemberKind => {
  if (member.actorUserId) return "user";
  if (member.actorIdentityId) return "identity";
  return "group";
};

export const memberActorId = (member: TSignerMember) =>
  member.actorUserId ?? member.actorIdentityId ?? member.actorGroupId ?? "";

export const memberLabel = (member: TSignerMember) => {
  if (member.actorUserId)
    return (
      member.details?.name ||
      member.details?.username ||
      member.details?.email ||
      member.actorUserId
    );
  if (member.actorIdentityId) return member.details?.name || member.actorIdentityId;
  return member.details?.name || member.details?.slug || member.actorGroupId || "Unknown";
};

export type SignerCaOption = {
  id: string;
  name: string;
  caType: CaType;
  digicert?: { appConnectionId: string; organizationId: number; productNameId: string };
  adcs?: { appConnectionId: string };
};

export const useSignerCaOptions = () => {
  const { data, isPending } = useV4Adapter("certificates").useCertificateAuthorities();
  const options: SignerCaOption[] = (data ?? [])
    .filter((ca) => ca.status === CaStatus.ACTIVE)
    .filter(
      (ca) =>
        [CaType.INTERNAL, CaType.AWS_PCA, CaType.AZURE_AD_CS, CaType.ADCS].includes(ca.type) ||
        (ca.type === CaType.DIGICERT && ca.configuration?.purpose === DigiCertCaPurpose.CodeSigning)
    )
    .map((ca) => ({
      id: ca.id,
      name: ca.name,
      caType: ca.type,
      digicert:
        ca.type === CaType.DIGICERT
          ? {
              appConnectionId: ca.configuration.appConnectionId,
              organizationId: ca.configuration.organizationId,
              productNameId: ca.configuration.productNameId
            }
          : undefined,
      adcs:
        ca.type === CaType.ADCS ? { appConnectionId: ca.configuration.appConnectionId } : undefined
    }));
  return { options, isPending };
};

export type SignerCertDraft = {
  caId: string;
  commonName: string;
  certificateTtlDays: string;
  certificateRenewBeforeDays: string;
  keySource: CertKeySource;
  keyAlgorithm: SignerKeyAlgorithm;
  hsmConnectorId: string;
  externalOrderId: string;
  useExistingKey: boolean;
  hsmKeyLabel: string;
  hsmKeyId: string;
  adcsTemplate: string;
};

export type SignerCertErrors = Partial<Record<keyof SignerCertDraft, string>>;

export const INITIAL_CERT_DRAFT: SignerCertDraft = {
  caId: "",
  commonName: "",
  certificateTtlDays: "365",
  certificateRenewBeforeDays: "",
  keySource: CertKeySource.Infisical,
  keyAlgorithm: SignerKeyAlgorithm.RSA_3072,
  hsmConnectorId: "",
  externalOrderId: "",
  useExistingKey: false,
  hsmKeyLabel: "",
  hsmKeyId: "",
  adcsTemplate: ""
};

export const usesExistingCertificate = (draft: SignerCertDraft) =>
  Boolean(draft.externalOrderId) && draft.useExistingKey;

export const renewBeforeValue = (draft: SignerCertDraft) =>
  draft.certificateRenewBeforeDays.trim() === "" ? null : Number(draft.certificateRenewBeforeDays);

export const isAlgorithmAllowed = (
  algorithm: SignerKeyAlgorithm,
  keySource: CertKeySource,
  minRsaKeyBits?: number,
  currentKeyAlgorithm?: SignerKeyAlgorithm
) => {
  if (algorithm === currentKeyAlgorithm) return true;
  if (keySource === CertKeySource.Hsm && !HSM_SUPPORTED_KEY_ALGORITHMS.includes(algorithm))
    return false;
  if (minRsaKeyBits && algorithm.startsWith("RSA_") && Number(algorithm.slice(4)) < minRsaKeyBits)
    return false;
  return true;
};

const allowedAlgorithms = (
  keySource: CertKeySource,
  minRsaKeyBits?: number,
  currentKeyAlgorithm?: SignerKeyAlgorithm
) =>
  Object.values(SignerKeyAlgorithm).filter((algorithm) =>
    isAlgorithmAllowed(algorithm, keySource, minRsaKeyBits, currentKeyAlgorithm)
  );

export const caCapabilities = (caOptions: SignerCaOption[], caId: string) => {
  const ca = caOptions.find((option) => option.id === caId);
  return { ca, ...getCaIssuanceCapabilities(ca?.caType) };
};

export const pickCa = (
  draft: SignerCertDraft,
  caOptions: SignerCaOption[],
  caId: string
): Partial<SignerCertDraft> => {
  const { requiresHsm, minRsaKeyBits } = caCapabilities(caOptions, caId);
  const keySource = requiresHsm ? CertKeySource.Hsm : draft.keySource;
  return {
    caId,
    externalOrderId: "",
    useExistingKey: false,
    keySource,
    keyAlgorithm: isAlgorithmAllowed(draft.keyAlgorithm, keySource, minRsaKeyBits)
      ? draft.keyAlgorithm
      : (allowedAlgorithms(keySource, minRsaKeyBits)[0] ?? draft.keyAlgorithm)
  };
};

export type HsmKeyLookup = {
  active: boolean;
  pending: boolean;
  keys: { keyId: string; keyAlgorithm: string }[] | undefined;
  choices: { keyId: string; keyAlgorithm: string }[];
  problem?: string;
  hint: string;
  keyIdRequired: boolean;
  unresolved: boolean;
  resolvedKeyId: string;
};

export const useHsmKeyLookup = (
  draft: SignerCertDraft,
  importCheckError?: string
): HsmKeyLookup => {
  const active = draft.keySource === CertKeySource.Hsm && usesExistingCertificate(draft);
  const typed = draft.hsmKeyLabel.trim();
  const [debounced] = useDebounce(typed);
  const {
    data: keys,
    isFetching,
    error
  } = useV4Adapter("codeSigning").useHsmConnectorKeys(draft.hsmConnectorId, debounced, active);
  const pending = isFetching || (Boolean(draft.hsmConnectorId) && debounced !== typed);
  const choices = (keys ?? []).filter((key) => Boolean(key.keyId));
  const canChoose = (keys?.length ?? 0) > 1 && choices.length > 0;
  let hint = "The label of the certificate's private key on the HSM.";
  if (pending) hint = "Looking up the key...";
  else if (keys?.length === 1)
    hint = keys[0].keyId ? `Found the key (ID ${keys[0].keyId}).` : "Found the key.";
  else if (keys && keys.length > 1)
    hint = canChoose
      ? `${keys.length} keys have this label. Select one below.`
      : `${keys.length} keys have this label and none has a key ID. Give the keys unique labels.`;
  let problem: string | undefined;
  if (error) problem = errorMessage(error) ?? "Could not look up the key.";
  else if (keys?.length === 0) problem = "No private key with this label in the connector's slot.";
  else if (importCheckError) problem = importCheckError;
  const keyIdRequired = Boolean(keys && keys.length > 1 && keys.some((key) => key.keyId));
  let resolvedKeyId = draft.hsmKeyId;
  if (keys?.length === 1) resolvedKeyId = keys[0].keyId;
  else if (!choices.some((key) => key.keyId === draft.hsmKeyId)) resolvedKeyId = "";
  return {
    active,
    pending,
    keys,
    choices: canChoose ? choices : [],
    problem,
    hint,
    keyIdRequired,
    unresolved: pending || keys?.length === 0,
    resolvedKeyId
  };
};

const wholeDays = (value: string, min: number, max: number) => {
  const parsed = Number(value);
  if (value.trim() === "" || !Number.isInteger(parsed)) return "Must be a whole number of days";
  if (parsed < min) return `Must be at least ${min} day${min === 1 ? "" : "s"}`;
  if (parsed > max) return `Must be at most ${max} days`;
  return undefined;
};

export const certificateErrors = (
  draft: SignerCertDraft,
  caOptions: SignerCaOption[],
  renewalTtlDays?: number | null
): SignerCertErrors => {
  const errors: SignerCertErrors = {};
  const { ca } = caCapabilities(caOptions, draft.caId);
  if (!draft.caId) errors.caId = "Certificate Authority is required";
  if (ca?.caType === CaType.ADCS && !draft.adcsTemplate.trim())
    errors.adcsTemplate = "Certificate template is required";
  if (!draft.externalOrderId) {
    if (!draft.commonName.trim()) errors.commonName = "Common Name is required";
    else if (draft.commonName.trim().length > 256)
      errors.commonName = "Must be 256 characters or fewer";
    const ttlError = wholeDays(draft.certificateTtlDays, 1, 3650);
    if (ttlError) errors.certificateTtlDays = ttlError;
  }
  if (draft.certificateRenewBeforeDays.trim() !== "") {
    const renewError = wholeDays(draft.certificateRenewBeforeDays, 1, 30);
    const ttl = draft.externalOrderId ? renewalTtlDays : Number(draft.certificateTtlDays);
    if (renewError) errors.certificateRenewBeforeDays = renewError;
    else if (
      !usesExistingCertificate(draft) &&
      ttl != null &&
      !(draft.externalOrderId && renewalTtlDays === undefined) &&
      Number(draft.certificateRenewBeforeDays) >= ttl
    )
      errors.certificateRenewBeforeDays =
        "Renew before must be less than the certificate validity (days).";
  }
  return errors;
};

export const keyErrors = (
  draft: SignerCertDraft,
  lookup: HsmKeyLookup,
  minRsaKeyBits?: number,
  currentKeyAlgorithm?: SignerKeyAlgorithm
): SignerCertErrors => {
  const errors: SignerCertErrors = {};
  if (draft.keySource === CertKeySource.Hsm && !draft.hsmConnectorId)
    errors.hsmConnectorId = "Pick an HSM Connector.";
  if (lookup.active) {
    if (!draft.hsmKeyLabel.trim())
      errors.hsmKeyLabel = "Enter the label of the certificate's private key on the HSM.";
    else if (lookup.unresolved)
      errors.hsmKeyLabel =
        lookup.problem ??
        "Wait for the key lookup, or enter the label of a private key on the HSM.";
    if (lookup.keyIdRequired && !lookup.resolvedKeyId) errors.hsmKeyId = "Select which key to use.";
  } else if (
    !isAlgorithmAllowed(draft.keyAlgorithm, draft.keySource, minRsaKeyBits, currentKeyAlgorithm)
  ) {
    errors.keyAlgorithm =
      draft.keySource === CertKeySource.Hsm
        ? "This algorithm is not supported by HSM-backed keys. Pick RSA-2048, RSA-4096, ECDSA P-256, or ECDSA P-384."
        : "This CA needs a larger RSA key.";
  }
  return errors;
};

type FieldsProps = {
  draft: SignerCertDraft;
  errors: SignerCertErrors;
  patch: (next: Partial<SignerCertDraft>) => void;
};

const DigiCertOrderField = ({
  draft,
  patch,
  digicert
}: FieldsProps & { digicert: NonNullable<SignerCaOption["digicert"]> }) => {
  const { data: orders = [], isPending } = useV4Adapter("codeSigning").useDigiCertOrders(digicert);
  const options = orders.map((order) => ({
    value: String(order.orderId),
    label: `${order.commonName || order.organizationName || "Code signing certificate"} (#${order.orderId})`,
    commonName: order.commonName
  }));
  return (
    <Field
      label="现有顺序"
      optional
      description="使用您已有的订单，而非创建新订单。名称和有效期将沿用该订单。留空以签发新证书。"
      wide
    >
      <Combobox
        label="现有顺序"
        clearable
        clearLabel="Clear existing order"
        loading={isPending}
        placeholder="签发新证书"
        emptyText="未找到现有订单。"
        options={options}
        value={draft.externalOrderId}
        onValueChange={(next) => {
          const picked = options.find((option) => option.value === next);
          patch({
            externalOrderId: next,
            useExistingKey: next ? draft.useExistingKey : false,
            commonName: picked ? picked.commonName || "Code signing certificate" : draft.commonName
          });
        }}
      />
    </Field>
  );
};

const AdcsTemplateField = ({
  draft,
  errors,
  patch,
  connectionId,
  isEdit
}: FieldsProps & { connectionId: string; isEdit: boolean }) => {
  const { data: templates = [], isPending } = useV4Adapter(
    "certificateAuthorities"
  ).useAdcsTemplates(connectionId, { enabled: Boolean(connectionId) });
  const description = isEdit
    ? "The AD CS template this signer requests. Changing it reissues the certificate."
    : "The AD CS template this signer requests. Use a code-signing template published on your CA.";
  return (
    <Field label="证书模板" description={description} error={errors.adcsTemplate} wide>
      {templates.length > 0 || isPending ? (
        <Combobox
          label="证书模板"
          clearable
          loading={isPending}
          placeholder={isPending ? "正在加载模板" : "选择模板"}
          invalid={Boolean(errors.adcsTemplate)}
          options={templates.map((template) => ({ value: template.name, label: template.name }))}
          value={draft.adcsTemplate}
          onValueChange={(next) => patch({ adcsTemplate: next })}
        />
      ) : (
        <Input
          value={draft.adcsTemplate}
          placeholder="CodeSigning"
          invalid={Boolean(errors.adcsTemplate)}
          onChange={(event) => patch({ adcsTemplate: event.target.value })}
        />
      )}
    </Field>
  );
};

export const SignerCertificateFields = ({
  draft,
  errors,
  patch,
  caOptions,
  casPending,
  isEdit = false,
  createCaHref
}: FieldsProps & {
  caOptions: SignerCaOption[];
  casPending: boolean;
  isEdit?: boolean;
  createCaHref?: string;
}) => {
  const { ca, supportsExistingOrderReuse } = caCapabilities(caOptions, draft.caId);
  let caDescription = isEdit
    ? "Changing the CA reissues the certificate immediately."
    : "The CA that issues the certificate.";
  if (!casPending && !caOptions.length && createCaHref)
    caDescription = "No active CAs can issue code signing certificates yet. Create one first.";
  return (
    <>
      <Field label="证书颁发机构" description={caDescription} error={errors.caId} wide>
        <Combobox
          label="证书颁发机构"
          loading={casPending}
          invalid={Boolean(errors.caId)}
          placeholder="选择证书颁发机构"
          emptyText="无可用的活跃 CA。"
          options={caOptions.map((option) => ({
            value: option.id,
            label: option.name,
            group: option.caType === CaType.INTERNAL ? "Internal CAs" : "External CAs"
          }))}
          value={draft.caId}
          onValueChange={(next) => patch(pickCa(draft, caOptions, next))}
        />
        {!casPending && !caOptions.length && createCaHref && (
          <div>
            <Button variant="link" icon="plus" asChild>
              <a href={createCaHref}>创建证书颁发机构</a>
            </Button>
          </div>
        )}
      </Field>
      {ca?.caType === CaType.ADCS && (
        <AdcsTemplateField
          draft={draft}
          errors={errors}
          patch={patch}
          connectionId={ca.adcs?.appConnectionId ?? ""}
          isEdit={isEdit}
        />
      )}
      {supportsExistingOrderReuse && ca?.digicert && (
        <DigiCertOrderField draft={draft} errors={errors} patch={patch} digicert={ca.digicert} />
      )}
      {!draft.externalOrderId && (
        <Field
          label="通用名称"
          description={
            isEdit
              ? "证书上的法定名称。更改它将重新签发证书。"
              : "证书上显示的法定名称。"
          }
          error={errors.commonName}
          wide
        >
          <Input
            value={draft.commonName}
            placeholder="Acme Mobile, Inc."
            invalid={Boolean(errors.commonName)}
            onChange={(event) => patch({ commonName: event.target.value })}
          />
        </Field>
      )}
      {!draft.externalOrderId && (
        <Field
          label="有效期（天）"
          description={
            isEdit
              ? "每张证书保持有效的时长。更改此项将重新签发证书。"
              : undefined
          }
          error={errors.certificateTtlDays}
        >
          <Input
            type="number"
            min={1}
            max={3650}
            width="sm"
            value={draft.certificateTtlDays}
            placeholder="365"
            invalid={Boolean(errors.certificateTtlDays)}
            onChange={(event) => patch({ certificateTtlDays: event.target.value })}
          />
        </Field>
      )}
      <Field
        label="提前续期（天）"
        optional
        description="在证书到期前提前此天数续订。留空则关闭自动续订。"
        error={errors.certificateRenewBeforeDays}
      >
        <Input
          type="number"
          min={1}
          max={30}
          width="sm"
          value={draft.certificateRenewBeforeDays}
          placeholder="关闭"
          invalid={Boolean(errors.certificateRenewBeforeDays)}
          onChange={(event) => patch({ certificateRenewBeforeDays: event.target.value })}
        />
      </Field>
    </>
  );
};

const HsmConnectorField = ({
  draft,
  errors,
  patch,
  orgId,
  projectId,
  isHsmLicensed
}: FieldsProps & { orgId: string; projectId: string; isHsmLicensed: boolean }) => {
  const { permission } = useProjectPermission(projectId);
  const { data: connectors = [], isPending: connectorsPending } = useV4Adapter(
    "certificateAuthorities"
  ).useHsmConnectors({ enabled: isHsmLicensed });
  const { data: hsmPlan } = useV4Adapter("certManagerSettings").useHsmPlan(orgId);
  const [adding, setAdding] = useState(false);
  const canCreate =
    permission.can(
      ProjectPermissionHsmConnectorActions.Attach,
      ProjectPermissionSub.HsmConnectors
    ) &&
    permission.can(ProjectPermissionHsmConnectorActions.Create, ProjectPermissionSub.HsmConnectors);
  return (
    <Field
      label="HSM 连接器"
      description="持有签名密钥的 HSM 连接器。"
      error={errors.hsmConnectorId}
      wide
    >
      <Combobox
        label="HSM 连接器"
        loading={connectorsPending && isHsmLicensed}
        invalid={Boolean(errors.hsmConnectorId)}
        placeholder="选择 HSM 连接器"
        emptyText="暂无 HSM 连接器。"
        options={connectors.map((connector) => ({
          value: connector.id,
          label: connector.name,
          description: `槽位 ${connector.slotLabel}`
        }))}
        value={draft.hsmConnectorId}
        onValueChange={(next) => patch({ hsmConnectorId: next })}
      />
      {canCreate && hsmPlan && (
        <div>
          <Button variant="link" icon="plus" onClick={() => setAdding(true)}>
            添加 HSM 连接器
          </Button>
        </div>
      )}
      {hsmPlan && (
        <AddHsmConnectorSheet orgId={orgId} plan={hsmPlan} open={adding} onOpenChange={setAdding} />
      )}
    </Field>
  );
};

const ExistingOrderKeyFields = ({
  draft,
  errors,
  patch,
  lookup,
  canUseExistingCertificate
}: FieldsProps & { lookup: HsmKeyLookup; canUseExistingCertificate: boolean }) => {
  const existing = usesExistingCertificate(draft);
  const labelProblem = draft.hsmKeyLabel.trim() ? lookup.problem : undefined;
  return (
    <>
      {draft.externalOrderId && !canUseExistingCertificate && (
        <Alert tone="warn">
          DigiCert 将在替换后的 72 小时内吊销该订单的当前证书。此后，该证书将无法再用于签名。
        </Alert>
      )}
      {draft.externalOrderId && canUseExistingCertificate && (
        <Field
          orientation="horizontal"
          label="使用现有密钥"
          description={
            draft.useExistingKey
              ? "使用此订单中已签发的证书及其在 HSM 上的密钥进行签名。"
              : "DigiCert 将向此订单签发新证书，并在 72 小时内吊销当前证书。此后，旧证书将无法再用于签名。"
          }
          wide
        >
          <Switch
            aria-label="使用现有密钥"
            checked={draft.useExistingKey}
            onCheckedChange={(checked) => patch({ useExistingKey: checked })}
          />
        </Field>
      )}
      {existing && (
        <Field
          label="密钥标签"
          description={lookup.hint}
          error={errors.hsmKeyLabel ?? labelProblem}
          wide
        >
          <Input
            value={draft.hsmKeyLabel}
            placeholder="acme-code-signing-2026"
            invalid={Boolean(errors.hsmKeyLabel || labelProblem)}
            onChange={(event) => patch({ hsmKeyLabel: event.target.value })}
          />
        </Field>
      )}
      {existing && lookup.choices.length > 0 && (
        <Field
          label="密钥 ID"
          description="HSM 上密钥的 CKA_ID。"
          error={errors.hsmKeyId}
          wide
        >
          <Combobox
            label="密钥 ID"
            placeholder="选择密钥"
            invalid={Boolean(errors.hsmKeyId)}
            value={lookup.resolvedKeyId || undefined}
            options={lookup.choices.map((key) => ({
              value: key.keyId,
              label: key.keyAlgorithm
                ? `ID ${key.keyId} (${hsmKeyAlgorithmLabels[key.keyAlgorithm as HsmKeyAlgorithm] ?? key.keyAlgorithm})`
                : `ID ${key.keyId}`
            }))}
            onValueChange={(next) => patch({ hsmKeyId: next })}
          />
        </Field>
      )}
    </>
  );
};

const keySourceHintFor = (requiresHsm: boolean, isHsm: boolean) => {
  if (requiresHsm) return "This CA only issues certificates with an HSM-backed key.";
  if (isHsm) return "Uses an HSM-backed key.";
  return "Infisical manages the keypair.";
};

export const SignerKeyFields = ({
  draft,
  errors,
  patch,
  orgId,
  projectId,
  requiresHsm,
  minRsaKeyBits,
  currentKeyAlgorithm,
  lookup,
  canUseExistingCertificate = true
}: FieldsProps & {
  orgId: string;
  projectId: string;
  requiresHsm: boolean;
  minRsaKeyBits?: number;
  currentKeyAlgorithm?: SignerKeyAlgorithm;
  lookup: HsmKeyLookup;
  canUseExistingCertificate?: boolean;
}) => {
  const { permission } = useProjectPermission(projectId);
  const { data: subscription } = useV4Adapter("codeSigning").useSubscription(orgId);
  const isHsmLicensed = Boolean(subscription?.hsm);
  const canAttach = permission.can(
    ProjectPermissionHsmConnectorActions.Attach,
    ProjectPermissionSub.HsmConnectors
  );
  const isHsm = draft.keySource === CertKeySource.Hsm;
  const hsmReason = hsmKeySourceReason(isHsmLicensed, canAttach);

  return (
    <>
      <Field label="密钥来源" description={keySourceHintFor(requiresHsm, isHsm)} wide>
        <Select
          aria-label="密钥来源"
          value={draft.keySource}
          disabled={requiresHsm}
          options={keySourceOptions({ hsmReason, requiresHsm })}
          onValueChange={(next) => {
            const keySource = next as CertKeySource;
            patch({
              keySource,
              keyAlgorithm: isAlgorithmAllowed(
                draft.keyAlgorithm,
                keySource,
                minRsaKeyBits,
                currentKeyAlgorithm
              )
                ? draft.keyAlgorithm
                : (allowedAlgorithms(keySource, minRsaKeyBits, currentKeyAlgorithm)[0] ??
                  draft.keyAlgorithm)
            });
          }}
        />
      </Field>
      {isHsm && (
        <HsmConnectorField
          draft={draft}
          errors={errors}
          patch={patch}
          orgId={orgId}
          projectId={projectId}
          isHsmLicensed={isHsmLicensed}
        />
      )}
      {isHsm && (
        <ExistingOrderKeyFields
          draft={draft}
          errors={errors}
          patch={patch}
          lookup={lookup}
          canUseExistingCertificate={canUseExistingCertificate}
        />
      )}
      {!usesExistingCertificate(draft) && (
        <Field
          label="密钥算法"
          description="RSA 兼容性广泛。ECDSA 体积更小且速度更快。"
          error={errors.keyAlgorithm}
          wide
        >
          <Select
            aria-label="密钥算法"
            invalid={Boolean(errors.keyAlgorithm)}
            value={draft.keyAlgorithm}
            options={allowedAlgorithms(draft.keySource, minRsaKeyBits, currentKeyAlgorithm).map(
              (algorithm) => ({ value: algorithm, label: signerKeyAlgorithmLabels[algorithm] })
            )}
            onValueChange={(next) => patch({ keyAlgorithm: next as SignerKeyAlgorithm })}
          />
        </Field>
      )}
    </>
  );
};
