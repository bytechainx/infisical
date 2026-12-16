import { useId, useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field, FieldSet } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { SecretInput } from "@infisical/cipher/ui/secret-input";
import { Select } from "@infisical/cipher/ui/select";
import { SheetSections } from "@infisical/cipher/ui/sheet";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Switch } from "@infisical/cipher/ui/switch";
import { Meta, SmallText } from "@infisical/cipher/ui/text";

import { downloadFile } from "@app/helpers/download";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { isScepRaCaSigningSupported } from "@app/hooks/api/ca/capabilities";
import {
  ScepChallengeType,
  type TPkiApplicationEnrollmentState
} from "@app/hooks/api/pkiApplications/types";

import { failed, saved } from "../../access/toast";
import { ConnectionCombobox } from "../../components/connection-combobox";
import { useConnectionCreateAction } from "../../components/connection-create-action";
import { providerMedia } from "../../components/provider-label";
import { useV4Adapter } from "../../data/adapters";
import {
  countText,
  ENROLLMENT_DOCS,
  type EnrollmentPanelProps,
  parseCount,
  type ScepDraft,
  withDraft
} from "./enrollment-model";
import { EnrollmentBody, EnrollmentFooter } from "./enrollment-shared";

const CHALLENGE_OPTIONS = [
  {
    value: ScepChallengeType.STATIC,
    label: "静态密码",
    description: "所有客户端均提供相同的共享质询密码。"
  },
  {
    value: ScepChallengeType.DYNAMIC,
    label: "动态（按客户端）",
    description: "每个客户端在注册前都会请求一个全新的一次性挑战码。"
  },
  {
    value: ScepChallengeType.MICROSOFT_INTUNE,
    label: "Microsoft Intune",
    description: "Intune 会将其自身的质询封装到每个设备请求中并进行验证。"
  }
];

type ErrorKey =
  | "challengePassword"
  | "validationConnectionId"
  | "dynamicChallengeExpiryMinutes"
  | "dynamicChallengeMaxPending";
type Errors = Partial<Record<ErrorKey, string>>;

type Edit = (patch: Partial<ScepDraft>) => void;

type ScepConfig = NonNullable<TPkiApplicationEnrollmentState["scep"]>;

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

const ScepEndpoints = ({ scep, profileSlug }: { scep: ScepConfig; profileSlug: string }) => (
  <>
    <FieldSet legend="端点">
      <Field
        label="SCEP 端点 URL"
        description="将您的 MDM 或 SCEP 客户端指向此 URL。对于 Windows 设备，请移除末尾的 /pkiclient.exe。"
      >
        <Snippet
          label="SCEP 端点 URL"
          copyLabel="Copy SCEP endpoint URL"
          value={scep.scepEndpointUrl}
        />
      </Field>
      {scep.challengeType === ScepChallengeType.DYNAMIC && scep.challengeEndpointUrl && (
        <Field
          label="质询端点 URL"
          description="用于签发一次性挑战码的已认证 POST 端点，例如 Jamf SCEPChallenge Webhook。"
        >
          <Snippet
            label="质询端点 URL"
            copyLabel="Copy challenge endpoint URL"
            value={scep.challengeEndpointUrl}
          />
        </Field>
      )}
    </FieldSet>
    {scep.raCertificatePem && (
      <FieldSet
        legend="RA 证书"
        actions={
          <Button
            variant="outline"
            size="sm"
            icon="download"
            onClick={() =>
              downloadFile(
                scep.raCertificatePem,
                `${profileSlug}-ra-cert.pem`,
                "application/x-pem-file"
              )
            }
          >
            下载 PEM
          </Button>
        }
      >
        <Stack gap={2}>
          <Meta mono>{profileSlug}-ra-cert.pem</Meta>
          <SmallText muted>
            {scep.raCertExpiresAt
              ? `过期时间：${formatDate(scep.raCertExpiresAt)}`
              : "过期时间未知"}
          </SmallText>
        </Stack>
      </FieldSet>
    )}
  </>
);

const IntuneConnectionField = ({
  projectId,
  canCreateConnection,
  value,
  error,
  onChange
}: {
  projectId: string;
  canCreateConnection: boolean;
  value: string;
  error?: string;
  onChange: (connectionId: string) => void;
}) => {
  const adapter = useV4Adapter("pkiApplications");
  const connections = adapter.useIntuneConnections(projectId);
  const noAccess = !connections.isPending && !connections.data?.length && !canCreateConnection;
  const create = useConnectionCreateAction(projectId, {
    app: AppConnection.MicrosoftIntune,
    onCreated: (connection) => onChange(connection.id)
  });
  const listed = connections.data ?? [];
  return (
    <>
      <Field
        label="Microsoft Intune 连接"
        description={
          noAccess
            ? "您无权访问任何 Microsoft Intune 连接。请联系管理员创建一个连接。"
            : "Intune 会验证每个设备请求的主题和 SAN。"
        }
        help={
          <DocumentationLink href={ENROLLMENT_DOCS.intune} subject="Microsoft Intune connections" />
        }
        error={error}
      >
        <ConnectionCombobox
          label="Microsoft Intune 连接"
          placeholder="选择连接"
          connections={[
            ...listed,
            ...create.created.filter((entry) => !listed.some(({ id }) => id === entry.id))
          ]}
          app={AppConnection.MicrosoftIntune}
          value={value}
          loading={connections.isPending}
          invalid={Boolean(error)}
          footer={create.footer}
          onChange={onChange}
        />
      </Field>
      {create.sheet}
    </>
  );
};

const ChallengeFields = ({
  value,
  errors,
  configured,
  projectId,
  canCreateConnection,
  onChallengeTypeChange,
  edit
}: {
  value: ScepDraft;
  errors: Errors;
  configured: boolean;
  projectId: string;
  canCreateConnection: boolean;
  onChallengeTypeChange: (challengeType: string) => void;
  edit: Edit;
}) => (
  <FieldSet legend="质询">
    <Field
      label="质询类型"
      description={
        CHALLENGE_OPTIONS.find((option) => option.value === value.challengeType)?.description
      }
    >
      <Select
        label="质询类型"
        value={value.challengeType}
        options={CHALLENGE_OPTIONS.map(({ value: option, label }) => ({
          value: option,
          label,
          media:
            option === ScepChallengeType.MICROSOFT_INTUNE
              ? providerMedia("app-connection", AppConnection.MicrosoftIntune)
              : undefined
        }))}
        onChange={onChallengeTypeChange}
      />
    </Field>
    {value.challengeType === ScepChallengeType.MICROSOFT_INTUNE && (
      <IntuneConnectionField
        projectId={projectId}
        canCreateConnection={canCreateConnection}
        value={value.validationConnectionId}
        error={errors.validationConnectionId}
        onChange={(validationConnectionId) => edit({ validationConnectionId })}
      />
    )}
    {value.challengeType === ScepChallengeType.STATIC && (
      <Field
        label="质询密码"
        description={
          configured
            ? "输入当前密码或设置新密码以保存更改。"
            : "每个 SCEP 客户端在注册时都会出示此共享密码。"
        }
        error={errors.challengePassword}
      >
        <SecretInput
          value={value.challengePassword}
          invalid={Boolean(errors.challengePassword)}
          autoComplete="new-password"
          onChange={(challengePassword) => edit({ challengePassword })}
        />
      </Field>
    )}
    {value.challengeType === ScepChallengeType.DYNAMIC && (
      <Grid columns={2} gap={16}>
        <Field label="质询有效期（分钟）" error={errors.dynamicChallengeExpiryMinutes}>
          <Input
            inputMode="numeric"
            value={value.dynamicChallengeExpiryMinutes}
            invalid={Boolean(errors.dynamicChallengeExpiryMinutes)}
            onChange={(event) => edit({ dynamicChallengeExpiryMinutes: event.target.value })}
          />
        </Field>
        <Field label="最大待处理质询数" error={errors.dynamicChallengeMaxPending}>
          <Input
            inputMode="numeric"
            value={value.dynamicChallengeMaxPending}
            invalid={Boolean(errors.dynamicChallengeMaxPending)}
            onChange={(event) => edit({ dynamicChallengeMaxPending: event.target.value })}
          />
        </Field>
      </Grid>
    )}
  </FieldSet>
);

const signRaReasonOf = (state: TPkiApplicationEnrollmentState) => {
  if (!isScepRaCaSigningSupported(state.caType))
    return `Not supported for ${state.caType} certificate authorities`;
  if (state.scepConfigured)
    return "Fixed once SCEP is set up. Disable SCEP and set it up again to change it.";
  return undefined;
};

const AdvancedOptions = ({
  value,
  state,
  edit
}: {
  value: ScepDraft;
  state: TPkiApplicationEnrollmentState;
  edit: Edit;
}) => (
  <FieldSet legend="高级选项">
    <Switch
      layout="row"
      label="使用 CA 签发 RA 证书"
      description="从此配置文件的 CA 颁发 RA 证书，以便 Apple 设备和 Microsoft Intune 等严格客户端能够将其链接到其信任的 CA。"
      checked={isScepRaCaSigningSupported(state.caType) && value.signRaWithCa}
      disabledReason={signRaReasonOf(state)}
      onCheckedChange={(signRaWithCa) => edit({ signRaWithCa })}
    />
    <Switch
      layout="row"
      label="在响应中包含 CA 证书"
      description="随签发的证书一并返回签发 CA 证书。"
      checked={value.includeCaCertInResponse}
      onCheckedChange={(includeCaCertInResponse) => edit({ includeCaCertInResponse })}
    />
    {value.challengeType !== ScepChallengeType.MICROSOFT_INTUNE && (
      <Switch
        layout="row"
        label="允许基于证书的续期"
        description="允许客户端使用其现有证书作为身份验证进行续期。"
        checked={value.allowCertBasedRenewal}
        onCheckedChange={(allowCertBasedRenewal) => edit({ allowCertBasedRenewal })}
      />
    )}
  </FieldSet>
);

const validate = (value: ScepDraft): Errors => {
  const isDynamic = value.challengeType === ScepChallengeType.DYNAMIC;
  return {
    validationConnectionId:
      value.challengeType === ScepChallengeType.MICROSOFT_INTUNE && !value.validationConnectionId
        ? "Select a Microsoft Intune connection"
        : undefined,
    challengePassword:
      value.challengeType === ScepChallengeType.STATIC && !value.challengePassword
        ? "Enter a challenge password"
        : undefined,
    dynamicChallengeExpiryMinutes:
      isDynamic && Number.isNaN(parseCount(value.dynamicChallengeExpiryMinutes))
        ? "Enter a whole number of minutes"
        : undefined,
    dynamicChallengeMaxPending:
      isDynamic && Number.isNaN(parseCount(value.dynamicChallengeMaxPending))
        ? "Enter a whole number"
        : undefined
  };
};

const toPayload = (value: ScepDraft, signRaWithCa: boolean) => {
  const challengeType = value.challengeType as ScepChallengeType;
  if (challengeType === ScepChallengeType.MICROSOFT_INTUNE)
    return {
      challengeType,
      includeCaCertInResponse: value.includeCaCertInResponse,
      allowCertBasedRenewal: false,
      signRaWithCa,
      validationConnectionId: value.validationConnectionId
    };
  return {
    challengeType,
    challengePassword: value.challengePassword || undefined,
    includeCaCertInResponse: value.includeCaCertInResponse,
    allowCertBasedRenewal: value.allowCertBasedRenewal,
    dynamicChallengeExpiryMinutes: parseCount(value.dynamicChallengeExpiryMinutes) ?? undefined,
    dynamicChallengeMaxPending: parseCount(value.dynamicChallengeMaxPending) ?? undefined,
    signRaWithCa
  };
};

const initialOf = ({ scep }: TPkiApplicationEnrollmentState): ScepDraft => ({
  challengeType: scep?.challengeType ?? ScepChallengeType.STATIC,
  challengePassword: "",
  includeCaCertInResponse: scep?.includeCaCertInResponse ?? true,
  allowCertBasedRenewal: scep?.allowCertBasedRenewal ?? true,
  dynamicChallengeExpiryMinutes: countText(scep?.dynamicChallengeExpiryMinutes ?? 60),
  dynamicChallengeMaxPending: countText(scep?.dynamicChallengeMaxPending ?? 100),
  validationConnectionId: scep?.validationConnectionId ?? "",
  signRaWithCa: scep?.signRaWithCa ?? false
});

export const ScepEnrollmentPanel = ({
  applicationId,
  profileId,
  profileSlug,
  projectId,
  state,
  header,
  body,
  draft,
  onDraft,
  onSaved,
  onCancel,
  busy,
  run,
  canCreateConnection
}: EnrollmentPanelProps<"scep"> & { canCreateConnection: boolean }) => {
  const adapter = useV4Adapter("pkiApplications");
  const set = adapter.useSetScepEnrollment();
  const clear = adapter.useClearScepEnrollment();
  const formId = useId();
  const [errors, setErrors] = useState<Errors>({});
  const configured = state.scepConfigured;
  const raSigningSupported = isScepRaCaSigningSupported(state.caType);
  const { value, change } = withDraft<ScepDraft>(initialOf(state), draft, onDraft);

  const edit: Edit = (patch) => {
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(patch) as ErrorKey[]).forEach((key) => delete next[key]);
      return next;
    });
    change(patch);
  };

  const submit = async () => {
    const next = validate(value);
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    try {
      await run(() =>
        set.mutateAsync({
          applicationId,
          profileId,
          ...toPayload(value, raSigningSupported && value.signRaWithCa)
        })
      );
      saved(configured ? "SCEP enrollment saved" : "SCEP enrollment enabled");
      onSaved();
    } catch (error) {
      failed(
        configured ? "Couldn't save SCEP enrollment" : "Couldn't enable SCEP enrollment",
        error
      );
    }
  };

  return (
    <SheetSections
      header={header}
      footer={
        <EnrollmentFooter
          method="scep"
          configured={configured}
          formId={formId}
          dirty={Boolean(draft)}
          pending={busy}
          busy={busy}
          onCancel={onCancel}
          applicationId={applicationId}
          profileId={profileId}
          clear={clear}
        />
      }
    >
      <EnrollmentBody {...body}>
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={24}>
            {configured && state.scep && (
              <ScepEndpoints scep={state.scep} profileSlug={profileSlug} />
            )}
            <ChallengeFields
              value={value}
              errors={errors}
              configured={configured}
              projectId={projectId}
              canCreateConnection={canCreateConnection}
              edit={edit}
              onChallengeTypeChange={(challengeType) =>
                edit({
                  challengeType,
                  ...(challengeType === ScepChallengeType.MICROSOFT_INTUNE &&
                    !configured &&
                    raSigningSupported && { signRaWithCa: true })
                })
              }
            />
            <AdvancedOptions value={value} state={state} edit={edit} />
          </Stack>
        </form>
      </EnrollmentBody>
    </SheetSections>
  );
};
