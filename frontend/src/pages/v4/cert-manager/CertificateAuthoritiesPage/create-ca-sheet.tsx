import { useRef, useState } from "react";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DatePicker } from "@infisical/cipher/ui/date-picker";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { addDays, format, parseISO } from "date-fns";

import { PostQuantumCertificatesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  ProjectPermissionHsmConnectorActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { InternalCaType } from "@app/hooks/api/ca/enums";
import {
  CA_KEY_TYPE_DESCRIPTIONS,
  CA_KEY_TYPE_LABELS,
  CaKeyType,
  getCaKeyAlgorithmOptions,
  getCaKeyType,
  getPreferredCaKeyAlgorithm,
  isKeyAlgorithmSupportedByKeySource
} from "@app/hooks/api/ca/keyAlgorithms";
import type {
  TCreateCertificateAuthorityDTO,
  TUnifiedCertificateAuthority
} from "@app/hooks/api/ca/types";
import {
  certKeyAlgorithms,
  FIPS_UNAVAILABLE_ALGORITHM_REASON,
  isAlgorithmUnavailableInFips,
  isPqcAlgorithm
} from "@app/hooks/api/certificates/constants";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { CertKeySource } from "@app/hooks/api/signers/types";

import { duplicateNameMessage, readableFailure, saved } from "../../access/toast";
import { useConnectionCreateAction } from "../../components/connection-create-action";
import { providerMedia } from "../../components/provider-label";
import { RegionCombobox } from "../../components/region-combobox";
import { useMultiStepClose } from "../../components/use-multi-step-close";
import { useV4Adapter } from "../../data/adapters";
import type { CaPlan } from "../../data/certificate-authorities/contract";
import { useUpgradeGate } from "../../license/useUpgradeGate";
import { hsmKeySourceReason, keySourceOptions } from "../components/key-source";
import { stepAside } from "../components/step-aside";
import { AddHsmConnectorSheet } from "../SettingsPage/hsm-connector-wizard";
import {
  type CaDraft,
  initialDraft,
  KEY_SOURCE_DESCRIPTIONS,
  PATH_LENGTHS,
  SUBJECT_FIELDS,
  toCreateCaDto,
  validateBasics,
  validateDistribution,
  validateKey,
  validateSubject
} from "./create-ca";
import { type FieldErrors, hasErrors } from "./crl";
import { CrlUrlsField, CrlValidityField } from "./crl-fields";
import { useCaScope } from "./scope";

type StepProps = {
  draft: CaDraft;
  errors: FieldErrors;
  set: <K extends keyof CaDraft>(key: K, value: CaDraft[K]) => void;
  patch: (next: Partial<CaDraft>) => void;
};

const BasicsStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={16}>
    <Field
      label="名称"
      name="name"
      description="用于引用此 CA 的唯一标识 (Slug)。"
      error={errors.name}
      wide
    >
      <Input
        value={draft.name}
        invalid={Boolean(errors.name)}
        placeholder="my-internal-ca"
        autoComplete="off"
        onChange={(event) => set("name", event.target.value)}
      />
    </Field>
    <Field
      label="CA 类型"
      description={
        draft.type === InternalCaType.ROOT
          ? "自签名并立即生效。"
          : "已创建，正等待证书。请生成其 CSR 并由父级 CA 签发。"
      }
      wide
    >
      <Select
        aria-label="CA 类型"
        value={draft.type}
        options={[
          { value: InternalCaType.ROOT, label: "根目录" },
          { value: InternalCaType.INTERMEDIATE, label: "中间 CA" }
        ]}
        onValueChange={(next) => set("type", next as InternalCaType)}
      />
    </Field>
  </Stack>
);

const SubjectStep = ({ draft, errors, patch }: StepProps) => (
  <Stack gap={16}>
    {SUBJECT_FIELDS.map(({ key, label, placeholder }) => {
      const error = key === "commonName" ? errors.commonName : undefined;
      return (
        <Field key={key} label={label} error={error} wide>
          <Input
            value={draft[key]}
            placeholder={placeholder}
            invalid={Boolean(error)}
            onChange={(event) => patch({ [key]: event.target.value })}
          />
        </Field>
      );
    })}
  </Stack>
);

const KeySourceField = ({
  draft,
  patch,
  plan,
  fipsEnabled
}: StepProps & { plan?: CaPlan; fipsEnabled?: boolean }) => {
  const { permission } = useCaScope();
  const canAttach = permission.can(
    ProjectPermissionHsmConnectorActions.Attach,
    ProjectPermissionSub.HsmConnectors
  );
  const hsmReason = hsmKeySourceReason(Boolean(plan?.hsm), canAttach);
  return (
    <Field label="密钥来源" description={KEY_SOURCE_DESCRIPTIONS[draft.keySource]} wide>
      <Select
        aria-label="密钥来源"
        value={draft.keySource}
        options={keySourceOptions({
          hsmReason,
          awsKms: { available: Boolean(plan?.pkiAwsKmsSigning) }
        })}
        onValueChange={(next) => {
          const source = next as CertKeySource;
          const keyType = getCaKeyType(draft.keyAlgorithm);
          patch({
            keySource: source,
            keyAlgorithm: isKeyAlgorithmSupportedByKeySource(source, draft.keyAlgorithm)
              ? draft.keyAlgorithm
              : getPreferredCaKeyAlgorithm(source, keyType, fipsEnabled)
          });
        }}
      />
    </Field>
  );
};

const HsmConnectorField = ({
  draft,
  errors,
  set,
  orgId,
  plan
}: StepProps & { orgId: string; plan?: CaPlan }) => {
  const { permission } = useCaScope();
  const { data: connectors = [], isPending } = useV4Adapter(
    "certificateAuthorities"
  ).useHsmConnectors({ enabled: Boolean(plan?.hsm) });
  const { data: hsmPlan } = useV4Adapter("certManagerSettings").useHsmPlan(orgId);
  const [adding, setAdding] = useState(false);
  const canAdd =
    Boolean(plan?.hsm && hsmPlan) &&
    permission.can(
      ProjectPermissionHsmConnectorActions.Attach,
      ProjectPermissionSub.HsmConnectors
    ) &&
    permission.can(ProjectPermissionHsmConnectorActions.Create, ProjectPermissionSub.HsmConnectors);
  return (
    <Field
      label="HSM 连接器"
      description="Infisical 用于生成 CA 签名密钥的 HSM。"
      error={errors.hsmConnectorId}
      wide
    >
      <Combobox
        label="HSM 连接器"
        value={draft.hsmConnectorId}
        loading={isPending}
        invalid={Boolean(errors.hsmConnectorId)}
        placeholder="选择 HSM 连接器"
        emptyText="暂无 HSM 连接器。请在证书管理设置中添加一个。"
        options={connectors.map((connector) => ({
          value: connector.id,
          label: connector.name,
          description: connector.slotLabel
        }))}
        onValueChange={(next) => set("hsmConnectorId", next)}
      />
      {canAdd && (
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

const AwsKeyFields = ({ draft, errors, set, projectId }: StepProps & { projectId: string }) => {
  const { data: connections = [], isPending } = useV4Adapter(
    "certificateAuthorities"
  ).useAvailableConnections(AppConnection.AWS, projectId);
  const create = useConnectionCreateAction(projectId, {
    app: AppConnection.AWS,
    onCreated: (connection) => set("appConnectionId", connection.id)
  });
  const options = [
    ...connections,
    ...create.created.filter((entry) => !connections.some(({ id }) => id === entry.id))
  ].map((connection) => ({
    value: connection.id,
    label: connection.name,
    media: providerMedia("app-connection", AppConnection.AWS)
  }));
  return (
    <>
      <Field
        label="AWS 连接"
        description="Infisical 使用它来创建密钥并发送签名请求。"
        error={errors.appConnectionId}
        wide
      >
        <Combobox
          label="AWS 连接"
          value={draft.appConnectionId}
          loading={isPending}
          invalid={Boolean(errors.appConnectionId)}
          placeholder="选择 AWS 连接"
          emptyText="暂无 AWS 连接。"
          options={options}
          footer={create.footer}
          onValueChange={(next) => set("appConnectionId", next)}
        />
      </Field>
      {create.sheet}
      <Field
        label="区域"
        description="用于创建 CA 签名密钥的 AWS 区域。"
        error={errors.region}
        wide
      >
        <RegionCombobox
          label="区域"
          value={draft.region}
          invalid={Boolean(errors.region)}
          placeholder="选择区域"
          onValueChange={(next) => set("region", next)}
        />
      </Field>
    </>
  );
};

const KeyTypeField = ({
  draft,
  set,
  plan,
  fipsEnabled
}: StepProps & { plan?: CaPlan; fipsEnabled?: boolean }) => {
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const keyType = getCaKeyType(draft.keyAlgorithm);
  const pqcLocked = !plan?.pkiPqc;
  return (
    <Field label="密钥类型" description={CA_KEY_TYPE_DESCRIPTIONS[keyType]} wide>
      <Select
        aria-label="密钥类型"
        value={keyType}
        options={Object.values(CaKeyType).map((type) => ({
          value: type,
          label: CA_KEY_TYPE_LABELS[type],
          meta: type !== CaKeyType.Classical && pqcLocked ? "Enterprise plan" : undefined
        }))}
        onValueChange={(next) => {
          const nextKeyType = next as CaKeyType;
          if (nextKeyType !== CaKeyType.Classical && pqcLocked) {
            openUpgradeGate({
              intent: PostQuantumCertificatesUpgradeIntent,
              paywallKey: "cert-manager.ca-key-algorithm"
            });
            return;
          }
          set(
            "keyAlgorithm",
            getPreferredCaKeyAlgorithm(draft.keySource, nextKeyType, fipsEnabled)
          );
        }}
      />
      {upgradeGate}
    </Field>
  );
};

const KeyAlgorithmField = ({
  draft,
  errors,
  set,
  plan,
  fipsEnabled
}: StepProps & { plan?: CaPlan; fipsEnabled?: boolean }) => {
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const pqcLocked = !plan?.pkiPqc;
  const keyType = getCaKeyType(draft.keyAlgorithm);
  return (
    <Field label="密钥算法" error={errors.keyAlgorithm} wide>
      <Combobox
        label="密钥算法"
        value={draft.keyAlgorithm}
        invalid={Boolean(errors.keyAlgorithm)}
        options={getCaKeyAlgorithmOptions(draft.keySource, keyType).map(({ label, value }) => {
          const fipsUnavailable = isAlgorithmUnavailableInFips(value, fipsEnabled);
          let meta: string | undefined;
          if (fipsUnavailable) meta = "Not available in FIPS mode";
          else if (isPqcAlgorithm(value) && pqcLocked) meta = "Enterprise plan";
          return {
            value,
            label,
            disabledReason: fipsUnavailable ? FIPS_UNAVAILABLE_ALGORITHM_REASON : undefined,
            meta
          };
        })}
        onValueChange={(next) => {
          if (isPqcAlgorithm(next) && pqcLocked) {
            openUpgradeGate({
              intent: PostQuantumCertificatesUpgradeIntent,
              paywallKey: "cert-manager.ca-key-algorithm"
            });
            return;
          }
          set("keyAlgorithm", next as CertKeyAlgorithm);
        }}
      />
      {upgradeGate}
    </Field>
  );
};

const RootValidityFields = ({ draft, errors, set }: StepProps) => (
  <>
    <Field
      label="有效期至"
      description="自签名根 CA 证书过期时间。"
      error={errors.notAfter}
      wide
    >
      <DatePicker
        width="sm"
        value={draft.notAfter ? parseISO(draft.notAfter) : undefined}
        disabled={{ before: addDays(new Date(), 1) }}
        onValueChange={(date) => set("notAfter", date ? format(date, "yyyy-MM-dd") : "")}
      />
    </Field>
    <Field
      label="路径长度"
      description="证书链中此 CA 之后可跟随的中间 CA 数量。-1 表示不限制。"
      wide
    >
      <Select
        aria-label="路径长度"
        width="xs"
        value={draft.maxPathLength}
        options={PATH_LENGTHS}
        onValueChange={(next) => set("maxPathLength", next)}
      />
    </Field>
  </>
);

const KeyStep = (
  props: StepProps & { orgId: string; projectId: string; plan?: CaPlan; fipsEnabled?: boolean }
) => {
  const { draft } = props;
  return (
    <Stack gap={16}>
      <KeySourceField {...props} />
      {draft.keySource === CertKeySource.Hsm && <HsmConnectorField {...props} />}
      {draft.keySource === CertKeySource.AwsKms && <AwsKeyFields {...props} />}
      <KeyTypeField {...props} />
      <KeyAlgorithmField {...props} />
      {draft.type === InternalCaType.ROOT && <RootValidityFields {...props} />}
    </Stack>
  );
};

const OcspLabel = ({ locked }: { locked: boolean }) => (
  <Inline gap={8} align="center">
    启用 OCSP
    {locked && (
      <Badge size="sm" tone="info">
        企业版
      </Badge>
    )}
  </Inline>
);

const DistributionStep = ({ draft, errors, set, patch, plan }: StepProps & { plan?: CaPlan }) => (
  <Stack gap={16}>
    <Switch
      layout="row"
      label={<OcspLabel locked={!plan?.pkiOcsp} />}
      description="已签发的证书包含用于响应吊销检查的 OCSP 响应器 URL。"
      checked={draft.isOcspEnabled}
      disabledReason={plan?.pkiOcsp ? undefined : "OCSP is on the Enterprise plan"}
      onCheckedChange={(checked) => set("isOcspEnabled", checked)}
    />
    <Switch
      layout="row"
      label="禁用托管 CRL URL"
      description="不在已签发的证书中包含 Infisical 管理的 CRL 端点，仅包含下方的自定义 URL。"
      checked={draft.disableManagedCrlDistributionPointUrl}
      onCheckedChange={(checked) => set("disableManagedCrlDistributionPointUrl", checked)}
    />
    <CrlUrlsField
      urls={draft.crlDistributionPointUrls}
      errors={errors}
      locked={!plan?.caCrl}
      onChange={(urls) => patch({ crlDistributionPointUrls: urls })}
    />
    <CrlValidityField
      value={draft.crlValidityDays}
      error={errors.crlValidityDays}
      locked={!plan?.caCrl}
      onChange={(value) => set("crlValidityDays", value)}
    />
  </Stack>
);

const useCreateCaDraft = (plan?: CaPlan) => {
  const [draft, setDraft] = useState<CaDraft>(() => initialDraft(plan));
  const [errors, setErrors] = useState<FieldErrors>({});
  const patch = (next: Partial<CaDraft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors({});
  };
  const set = <K extends keyof CaDraft>(key: K, value: CaDraft[K]) =>
    patch({ [key]: value } as Partial<CaDraft>);
  const check = (validate: (draft: CaDraft) => FieldErrors) => {
    const next = validate(draft);
    setErrors(next);
    return !hasErrors(next);
  };
  const reset = () => {
    setDraft(initialDraft(plan));
    setErrors({});
  };
  const changed = JSON.stringify(draft) !== JSON.stringify(initialDraft(plan));
  return { stepProps: { draft, errors, set, patch }, check, reset, changed };
};

export const CreateCaSheet = ({
  orgId,
  projectId,
  open,
  onOpenChange,
  onCreated
}: {
  orgId: string;
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (ca: TUnifiedCertificateAuthority) => void;
}) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: serverConfig } = useV4Adapter("admin").useServerConfig();
  const fipsEnabled = serverConfig?.fipsEnabled;
  const { data: plan } = adapter.useCaPlan(orgId);
  const create = adapter.useCreateCa();
  const { stepProps, check, reset, changed } = useCreateCaDraft(plan);
  const { draft } = stepProps;
  const [step, setStep] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const completed = useRef(false);

  const close = () => {
    reset();
    setStep(0);
    onOpenChange(false);
  };

  const requestClose = () => {
    if (completed.current) {
      completed.current = false;
      return;
    }
    if (step > 0 || changed) setDiscarding(true);
    else close();
  };

  const submit = async () => {
    let created: TUnifiedCertificateAuthority;
    try {
      created = await create.mutateAsync(toCreateCaDto(draft) as TCreateCertificateAuthorityDTO);
    } catch (error) {
      const duplicate = duplicateNameMessage(error, draft.name.trim());
      if (duplicate) return { fields: { name: duplicate }, step: 0 };
      return readableFailure("Could not create the CA.")(error);
    }
    saved(`CA ${draft.name} created`);
    completed.current = true;
    close();
    onCreated?.(created);
    return true;
  };

  const stepClose = useMultiStepClose();

  return (
    <>
      <MultiStep
        onCancel={stepClose.onCancel}
        variant="sheet"
        completeVariant="accent"
        layout="aside"
        title="创建内部 CA"
        open={open}
        step={step}
        onStepChange={stepClose.step(setStep)}
        onOpenChange={stepClose.open((next) => (next ? onOpenChange(true) : requestClose()))}
        completeLabel="Create CA"
        onComplete={submit}
        steps={[
          {
            title: "基础",
            summary: draft.name || undefined,
            validate: () => check(validateBasics),
            content: <BasicsStep {...stepProps} />
          },
          {
            title: "主题",
            aside: stepAside(
              "These fields form the distinguished name that identifies this CA on every certificate it issues. Set at least one."
            ),
            summary: draft.commonName || draft.organization || undefined,
            validate: () => check(validateSubject),
            content: <SubjectStep {...stepProps} />
          },
          {
            title: "密钥与有效期",
            summary: certKeyAlgorithms.find(({ value }) => value === draft.keyAlgorithm)?.label,
            aside: stepAside(
              "With an HSM key source, only the ECDSA composite combinations are available.",
              ...(draft.type === InternalCaType.ROOT
                ? [
                    "A root CA is self-signed when it's created, so its validity and path length are set here."
                  ]
                : [])
            ),
            validate: () => check((current) => validateKey(current, fipsEnabled)),
            content: (
              <KeyStep
                {...stepProps}
                orgId={orgId}
                projectId={projectId}
                plan={plan}
                fipsEnabled={fipsEnabled}
              />
            )
          },
          {
            title: "分布",
            aside: stepAside(
              "Certificates from this CA carry revocation endpoints that clients use to check their status. OCSP answers for one certificate at a time, and a CRL lists every certificate the CA has revoked."
            ),
            validate: () => check(validateDistribution),
            content: <DistributionStep {...stepProps} plan={plan} />
          }
        ]}
      />
      <DiscardChangesAlertDialog
        open={discarding}
        onOpenChange={setDiscarding}
        onDiscard={() => {
          setDiscarding(false);
          close();
        }}
        description="您的证书颁发机构设置将会丢失。"
      />
    </>
  );
};
